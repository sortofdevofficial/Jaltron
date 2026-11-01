// Vercel serverless function: private relay so the Discord bot can reach Groq
// from a host whose network Groq refuses (HTTP 403 "check your network settings").
// Auth: x-ai-key must equal a hash of the key, so only the bot (which holds the key) can call it.
const crypto = require('crypto');
const GROQ = 'https://api.groq.com/openai/v1/chat/completions';
const KEY = process.env.GROQ_KEY || '';
const TOKEN = KEY ? crypto.createHash('sha256').update(KEY).digest('hex').slice(0, 16) : '';

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (!KEY) return res.status(503).json({ error: 'GROQ_KEY is not set in Vercel' });
  if (req.headers['x-ai-key'] !== TOKEN) return res.status(401).json({ error: 'Unauthorized' });

  const b = req.body && typeof req.body === 'object' ? req.body : {};
  const body = {
    model: String(b.model || 'openai/gpt-oss-20b').slice(0, 60),
    messages: (Array.isArray(b.messages) ? b.messages : []).slice(0, 3).map(m => ({
      role: m && m.role === 'system' ? 'system' : 'user',
      content: String((m && m.content) || '').slice(0, 2000),
    })),
    max_tokens: Math.min(Math.max(Number(b.max_tokens) || 300, 1), 900),
    temperature: Math.min(Math.max(Number(b.temperature) || 0.4, 0), 1),
    top_p: Math.min(Math.max(Number(b.top_p) || 0.9, 0), 1),
  };
  if (typeof b.reasoning_effort === 'string') body.reasoning_effort = b.reasoning_effort.slice(0, 8);

  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 25000);
  try {
    const r = await fetch(GROQ, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctl.signal,
    });
    const text = await r.text();
    return res.status(r.status).setHeader('Content-Type', 'application/json').send(text);
  } catch {
    return res.status(502).json({ error: 'AI relay failed' });
  } finally { clearTimeout(timer); }
};
