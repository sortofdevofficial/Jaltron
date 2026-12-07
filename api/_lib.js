import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { PLANS } from "../plans.js";

if (!getApps().length) initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || "{}")) });
export const db = getFirestore(), FV = FieldValue;
export const now = () => Math.floor(Date.now() / 1000);
export const today = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10); // IST day
export const E = (c, m) => Object.assign(new Error(m), { c });
export const planOf = (s) => (s && s.exp > now() && PLANS[s.plan] ? s.plan : "free");
export const DEF = "You are Jaltron, a concise, structured study and business planning assistant. Use clear headings and bullet points. Use standard Unicode emojis sparingly. Write math with plain Unicode symbols and fractions as a/b. Never use LaTeX, tables or :shortcode: emoji names.";

export const wrap = (fn) => async (req, res) => {
  try { if (req.method !== "POST") throw E(405, "Method not allowed"); await fn(req, res); }
  catch (e) { if (!e.c) console.error(e); res.status(e.c || 500).json({ error: e.c ? e.message : "Something went wrong, please try again" }); }
};

// Verifies the Firebase ID token sent as "Authorization: Bearer <token>"
export async function user(req) {
  const t = (req.headers.authorization || "").slice(7);
  if (!t) throw E(401, "Please sign in");
  try { return await getAuth().verifyIdToken(t); } catch { throw E(401, "Session expired — please sign in again"); }
}

// Marks an order paid (an admin approves it after the user contacts us) and grants 30 days. Safe to call twice.
export async function activate(id, ref = "manual") {
  const oref = db.doc(`o/${id}`);
  return db.runTransaction(async (t) => {
    const o = (await t.get(oref)).data();
    if (!o) throw E(404, "Order not found");
    if (o.s === "p") return o;
    if (o.s === "x") throw E(409, "This order was cancelled");
    const sref = db.doc(`s/${o.u}`), s = (await t.get(sref)).data(), exp = (s && s.exp > now() && s.plan === o.p ? s.exp : now()) + 30 * 86400;
    t.set(sref, { plan: o.p, exp }, { merge: true });
    t.update(oref, { s: "p", pid: ref, pa: now(), exp });
    return { ...o, s: "p", pid: ref, exp };
  });
}

// ---------- AI (Groq → Groq #2 → Gemini) with the daily plan limit ----------
const groq = (k, sys, p, mt) => fetch("https://api.groq.com/openai/v1/chat/completions", {
  method: "POST", headers: { Authorization: `Bearer ${k}`, "Content-Type": "application/json" },
  body: JSON.stringify({ model: "openai/gpt-oss-20b", messages: [{ role: "system", content: sys }, { role: "user", content: p }], temperature: 0.6, max_completion_tokens: mt })
}).then(async (r) => { if (!r.ok) throw 0; return (await r.json()).choices?.[0]?.message?.content || ""; });
const gem = (k, sys, p, mt) => fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(k)}`, {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: "user", parts: [{ text: p }] }], generationConfig: { temperature: 0.6, maxOutputTokens: mt } })
}).then(async (r) => { if (!r.ok) throw 0; return (await r.json()).candidates?.[0]?.content?.parts?.[0]?.text || ""; });

export async function ask(uid, prompt, system, max) {
  if (typeof prompt !== "string" || !prompt || prompt.length > 30000) throw E(400, "Prompt is required.");
  const sref = db.doc(`s/${uid}`), d = today();
  await db.runTransaction(async (t) => {
    const s = (await t.get(sref)).data() || {}, lim = PLANS[planOf(s)].ai, n = s.aid === d ? s.ain || 0 : 0;
    if (n >= lim) throw E(429, `Daily AI limit reached (${lim}/day on your plan)`);
    t.set(sref, { aid: d, ain: n + 1 }, { merge: true });
  });
  const sys = typeof system === "string" && system ? system.slice(0, 4000) : DEF, mt = Math.min(Math.max(+max || 1500, 300), 4000), env = process.env;
  const q = [[env.GROQ_KEY, groq, "Groq #1"], [env.GROQ_KEY2, groq, "Groq #2"], [env.GEMINI_KEY, gem, "Gemini"]].filter((x) => x[0]);
  for (const [k, fn, engine] of q) { try { const reply = await fn(k, sys, prompt, mt); if (reply) return { reply, engine }; } catch {} }
  await sref.set({ ain: FV.increment(-1) }, { merge: true }); // failed requests don't count
  throw E(502, q.length ? "AI is busy right now, please try again" : "AI isn't configured yet");
}
