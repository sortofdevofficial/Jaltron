export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { action, prompt, system, imageBase64, provider } = req.body || {};

  // 1. Handle ImgBB Image Upload via Vercel IMGBB_KEY
  if (action === "upload_image") {
    const imgbbKey = process.env.IMGBB_KEY;
    if (!imgbbKey) {
      return res.status(500).json({ error: "IMGBB_KEY is not configured in Vercel." });
    }
    if (!imageBase64) {
      return res.status(400).json({ error: "Missing image data." });
    }

    try {
      const form = new URLSearchParams();
      form.append("key", imgbbKey);
      form.append("image", imageBase64);

      const uploadRes = await fetch("https://api.imgbb.com/1/upload", {
        method: "POST",
        body: form,
      });
      const uploadData = await uploadRes.json();

      if (!uploadData.success) {
        return res.status(400).json({ error: uploadData.error?.message || "ImgBB upload failed" });
      }

      return res.status(200).json({
        url: uploadData.data.display_url,
        thumb: uploadData.data.thumb?.url || uploadData.data.display_url,
      });
    } catch (err) {
      return res.status(500).json({ error: "ImgBB server error: " + err.message });
    }
  }

  // 2. Handle AI Generation (Auto-failover: GROQ_KEY -> GROQ_KEY2 -> GEMINI_KEY)
  if (!prompt || typeof prompt !== "string") {
    return res.status(400).json({ error: "Prompt is required." });
  }

  const sysMsg =
    system ||
    "You are Jaltron, a concise, structured study and business planning assistant. Use clear headings and bullet points.";

  async function callGroq(apiKey) {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "openai/gpt-oss-20b",
        messages: [
          { role: "system", content: sysMsg },
          { role: "user", content: prompt },
        ],
        temperature: 0.6,
        max_completion_tokens: 1500,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Groq HTTP ${response.status}: ${errText}`);
    }

    const data = await response.json();
    return data.choices?.[0]?.message?.content || "";
  }

  async function callGemini(apiKey) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(
      apiKey
    )}`;
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: sysMsg }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.6, maxOutputTokens: 1500 },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Gemini HTTP ${response.status}: ${errText}`);
    }

    const data = await response.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || "";
  }

  // Build ordered queue of available keys based on user selection or auto-fallback
  const queue = [];
  if (provider === "gemini") {
    if (process.env.GEMINI_KEY) queue.push({ name: "Gemini", fn: () => callGemini(process.env.GEMINI_KEY) });
    if (process.env.GROQ_KEY) queue.push({ name: "Groq #1", fn: () => callGroq(process.env.GROQ_KEY) });
    if (process.env.GROQ_KEY2) queue.push({ name: "Groq #2", fn: () => callGroq(process.env.GROQ_KEY2) });
  } else {
    if (process.env.GROQ_KEY) queue.push({ name: "Groq #1", fn: () => callGroq(process.env.GROQ_KEY) });
    if (process.env.GROQ_KEY2) queue.push({ name: "Groq #2", fn: () => callGroq(process.env.GROQ_KEY2) });
    if (process.env.GEMINI_KEY) queue.push({ name: "Gemini", fn: () => callGemini(process.env.GEMINI_KEY) });
  }

  if (queue.length === 0) {
    return res.status(500).json({
      error: "No API keys found. Set GROQ_KEY, GROQ_KEY2, or GEMINI_KEY in Vercel Environment Variables.",
    });
  }

  let lastError = "";
  for (const engine of queue) {
    try {
      const reply = await engine.fn();
      if (reply) {
        return res.status(200).json({ reply, engine: engine.name });
      }
    } catch (err) {
      lastError = err.message;
      // Automatically tries the next key in queue on 429 rate-limit or network failure
    }
  }

  return res.status(502).json({ error: "All configured AI keys failed. Last error: " + lastError });
}