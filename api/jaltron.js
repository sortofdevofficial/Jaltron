import { E, wrap, user, ask } from "./_lib.js";

export const config = { maxDuration: 60 }; // reading PDFs can take a while

export default wrap(async (req, res) => {
  await user(req);
  const { action, prompt, system, imageBase64, max, files } = req.body || {};
  if (action === "upload_image") {
    if (!process.env.IMGBB_KEY) throw E(500, "Image uploads aren't set up yet");
    if (typeof imageBase64 !== "string" || !imageBase64 || imageBase64.length > 4e6) throw E(400, "Missing or too large image");
    const r = await (await fetch("https://api.imgbb.com/1/upload", { method: "POST", body: new URLSearchParams({ key: process.env.IMGBB_KEY, image: imageBase64 }) })).json();
    if (!r.success) throw E(400, r.error?.message || "Upload failed");
    return res.json({ url: r.data.display_url, thumb: r.data.thumb?.url || r.data.display_url });
  }
  res.json(await ask(prompt, system, max, files));
});
