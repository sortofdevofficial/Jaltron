import { createRemoteJWKSet, jwtVerify } from "jose";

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
const gem = (k, sys, p, mt) => fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(k)}`, {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: "user", parts: [{ text: p }] }], generationConfig: { temperature: 0.6, maxOutputTokens: mt } })
}).then(async (r) => { if (!r.ok) throw 0; return (await r.json()).candidates?.[0]?.content?.parts?.[0]?.text || ""; });

export async function ask(prompt, system, max) {
  if (typeof prompt !== "string" || !prompt || prompt.length > 30000) throw E(400, "Prompt is required.");
  const sys = typeof system === "string" && system ? system.slice(0, 4000) : DEF, mt = Math.min(Math.max(+max || 1500, 300), 4000), env = process.env;
  const q = [[env.GROQ_KEY, groq, "Groq #1"], [env.GROQ_KEY2, groq, "Groq #2"], [env.GEMINI_KEY, gem, "Gemini"]].filter((x) => x[0]);
  for (const [k, fn, engine] of q) { try { const reply = await fn(k, sys, prompt, mt); if (reply) return { reply, engine }; } catch {} }
  throw E(502, q.length ? "AI is busy right now, please try again" : "AI isn't configured yet");
}
