import { createRemoteJWKSet, jwtVerify } from "jose";
import { AW } from "../plans.js";

const PROJECT = process.env.FIREBASE_PROJECT_ID || "jaltron0";
const JWKS = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));
export const E = (c, m) => Object.assign(new Error(m), { c });
export const DEF = "You are Jaltron, a concise, structured study and business planning assistant. Use clear headings and bullet points.";

export const wrap = (fn) => async (req, res) => {
  try { if (req.method !== "POST") throw E(405, "Method not allowed"); await fn(req, res); }
  catch (e) { if (!e.c) console.error(e); res.status(e.c || 500).json({ error: e.c ? e.message : "Something went wrong, please try again" }); }
};

// Checks the Firebase login token ("Authorization: Bearer <token>") against Google's public keys — no keys or secrets needed.
export async function user(req) {
  const t = (req.headers.authorization || "").slice(7);
  if (!t) throw E(401, "Please sign in");
  try {
    const { payload } = await jwtVerify(t, JWKS, { issuer: `https://securetoken.google.com/${PROJECT}`, audience: PROJECT });
    if (!payload.sub) throw 0;
    return { uid: payload.sub };
  } catch { throw E(401, "Session expired — please sign in again"); }
}

// ---------- AI (Groq → Groq #2 → Gemini) ----------
const groq = (k, sys, p, mt) => fetch("https://api.groq.com/openai/v1/chat/completions", {
  method: "POST", headers: { Authorization: `Bearer ${k}`, "Content-Type": "application/json" },
  body: JSON.stringify({ model: "openai/gpt-oss-20b", messages: [{ role: "system", content: sys }, { role: "user", content: p }], temperature: 0.6, max_completion_tokens: mt })
}).then(async (r) => { if (!r.ok) throw 0; return (await r.json()).choices?.[0]?.message?.content || ""; });
const gem = (k, sys, p, mt, parts = []) => fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(k)}`, {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: "user", parts: [...parts, { text: p }] }], generationConfig: { temperature: 0.6, maxOutputTokens: mt } })
}).then(async (r) => { if (!r.ok) throw 0; return (await r.json()).candidates?.[0]?.content?.parts?.[0]?.text || ""; });

// Fetches an attached file from storage (public read) so Gemini can look at it
async function getFile(f) {
  if (!/^[a-f0-9]{32}$/.test(f?.id || "")) throw E(400, "Bad file");
  const r = await fetch(`${AW.url}/storage/buckets/${AW.bucket}/files/${f.id}/view?project=${AW.project}`);
  if (!r.ok) throw E(400, "Couldn't read an attached file");
  const type = (r.headers.get("content-type") || "").split(";")[0], buf = Buffer.from(await r.arrayBuffer());
  if (!/^(image\/(png|jpeg|webp)|application\/pdf|text\/plain)$/.test(type) || buf.length > 12e6) throw E(400, "Unsupported or too large file");
  return { inlineData: { mimeType: type, data: buf.toString("base64") } };
}

export async function ask(prompt, system, max, files) {
  if (typeof prompt !== "string" || !prompt || prompt.length > 30000) throw E(400, "Prompt is required.");
  const sys = typeof system === "string" && system ? system.slice(0, 4000) : DEF, mt = Math.min(Math.max(+max || 1500, 300), 4000), env = process.env;
  const fl = Array.isArray(files) ? files.slice(0, 3) : [];
  if (fl.length) { // images / PDFs / text files → Gemini only (it can see them)
    if (!env.GEMINI_KEY) throw E(500, "Reading images and PDFs isn't set up yet");
    const parts = await Promise.all(fl.map(getFile));
    try { const reply = await gem(env.GEMINI_KEY, sys, prompt, mt, parts); if (reply) return { reply, engine: "Gemini" }; } catch {}
    throw E(502, "Couldn't read the file right now, please try again");
  }
  const q = [[env.GROQ_KEY, groq, "Groq #1"], [env.GROQ_KEY2, groq, "Groq #2"], [env.GEMINI_KEY, gem, "Gemini"]].filter((x) => x[0]);
  for (const [k, fn, engine] of q) { try { const reply = await fn(k, sys, prompt, mt); if (reply) return { reply, engine }; } catch {} }
  throw E(502, q.length ? "AI is busy right now, please try again" : "AI isn't configured yet");
}
