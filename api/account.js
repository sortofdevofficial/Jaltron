import { db, now, E, wrap, user, ask, planOf, DEF } from "./_lib.js";
import { PLANS } from "../plans.js";

export default wrap(async (req, res) => {
  const u = await user(req), b = req.body || {}, mine = async () => (await db.doc(`u/${u.uid}`).get()).data() || {};

  // Place an order for a paid plan; an admin approves it after the user contacts us
  if (b.a === "order") {
    const p = PLANS[b.plan]; if (!p?.pr) throw E(400, "Pick a paid plan");
    if ((await db.collection("o").where("u", "==", u.uid).where("s", "==", "c").count().get()).data().count >= 3) throw E(429, "You already have 3 pending orders — send us an order ID first");
    const id = "JAL-" + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 5).toUpperCase();
    await db.doc(`o/${id}`).set({ u: u.uid, un: (await mine()).un || "", p: b.plan, a: p.pr * 100, s: "c", ts: now() });
    return res.json({ id });
  }

  // Create a workspace (respects the plan's workspace limit)
  if (b.a === "ws") {
    const n = String(b.n || "").trim().slice(0, 40); if (!n) throw E(400, "Give the workspace a name");
    const [s, c] = await Promise.all([db.doc(`s/${u.uid}`).get(), db.collection("w").where("o", "==", u.uid).count().get()]), lim = PLANS[planOf(s.data())].ws;
    if (c.data().count >= lim) throw E(403, `Your plan allows ${lim} workspace${lim > 1 ? "s" : ""} — see Plans`);
    const r = await db.collection("w").add({ n, o: u.uid, m: [u.uid], mu: { [u.uid]: (await mine()).un || "" }, ts: now() });
    return res.json({ id: r.id });
  }

  // Ask the AI inside a workspace's team chat (reply is posted by the server)
  if (b.a === "tai") {
    const w = (await db.doc(`w/${b.w}`).get()).data(); if (!w?.m?.includes(u.uid)) throw E(403, "You're not in this workspace");
    const col = db.collection(`w/${b.w}/c`), hist = (await col.orderBy("ts", "desc").limit(10).get()).docs.reverse().map((d) => `${d.data().u}: ${String(d.data().m).slice(0, 500)}`).join("\n");
    const r = await ask(u.uid, `Team chat so far:\n${hist}\n\nReply helpfully and concisely to the latest message.`, DEF, 800);
    await col.add({ m: r.reply.slice(0, 4000), u: "Jaltron", uid: "ai", ai: 1, ts: now() });
    return res.json({ ok: 1 });
  }
  throw E(400, "Bad request");
});
