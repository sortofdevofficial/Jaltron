import { db, now, E, wrap, user, activate } from "./_lib.js";
import { PLANS } from "../plans.js";

const ADMINS = ["HUZ7CC8riHQTNivdnYZzP1UYiIk2"]; // admin account IDs (you can also add more in the ADMIN_UIDS env var)
const clean = (s) => String(s || "").trim().toLowerCase().replace(/[^a-z0-9_]/g, "");

export default wrap(async (req, res) => {
  const u = await user(req);
  if (![...ADMINS, ...(process.env.ADMIN_UIDS || "").split(",").map((x) => x.trim())].includes(u.uid)) throw E(403, "Not an admin");
  const b = req.body || {}, out = (x) => res.json(x), down = (uid) => db.doc(`s/${uid}`).set({ plan: "free", exp: 0 }, { merge: true });

  switch (b.a) {
    case "me": return out({ ok: 1 });

    case "stats": {
      const [us, paid, act] = await Promise.all([db.collection("u").count().get(), db.collection("o").where("s", "==", "p").get(), db.collection("s").where("exp", ">", now()).get()]);
      const active = {}; act.docs.forEach((d) => { const p = d.data().plan; active[p] = (active[p] || 0) + 1; });
      return out({ users: us.data().count, orders: paid.size, revenue: paid.docs.reduce((a, d) => a + (d.data().a || 0), 0) / 100, active });
    }

    case "orders": {
      const k = String(b.q || "").toLowerCase();
      const l = (await db.collection("o").orderBy("ts", "desc").limit(400).get()).docs.map((d) => ({ id: d.id, ...d.data() }))
        .filter((o) => (!b.s || o.s === b.s) && (!k || [o.id, o.pid, o.un, o.p, o.u].some((x) => String(x || "").toLowerCase().includes(k))));
      return out(l.slice(0, 100));
    }

    case "users": {
      const q = String(b.q || "").trim(), c = db.collection("u");
      const docs = /^[A-Za-z0-9]{20,40}$/.test(q) ? [await c.doc(q).get()].filter((d) => d.exists)
        : (await (q ? c.where("un", ">=", clean(q)).where("un", "<=", clean(q) + "\uf8ff").limit(25) : c.orderBy("ts", "desc").limit(25)).get()).docs;
      const ss = docs.length ? await db.getAll(...docs.map((d) => db.doc(`s/${d.id}`))) : [];
      return out(docs.map((d, i) => ({ id: d.id, ...d.data(), ...ss[i].data() })));
    }

    case "setplan": {
      const { uid, plan } = b, days = Math.min(Math.max(+b.days || 30, 1), 3650);
      if (!uid || (plan !== "free" && !PLANS[plan])) throw E(400, "Bad request");
      if (plan === "free") await down(uid);
      else {
        const exp = now() + days * 86400, un = (await db.doc(`u/${uid}`).get()).data()?.un || "";
        await db.doc(`s/${uid}`).set({ plan, exp }, { merge: true });
        await db.doc(`o/MAN-${Date.now().toString(36).toUpperCase()}`).set({ u: uid, un, p: plan, a: 0, s: "p", pid: "manual", pa: now(), ts: now(), exp, m: 1, by: u.uid });
      }
      return out({ ok: 1 });
    }

    case "approve": return out(await activate(b.id, String(b.pid || "manual").slice(0, 60)));   // user paid us (Discord / website) → activate
    case "cancel": {
      const r = db.doc(`o/${b.id}`), o = (await r.get()).data(); if (!o) throw E(404, "Order not found");
      if (o.s !== "c") throw E(400, "Only pending orders can be cancelled");
      await r.update({ s: "x", xa: now() }); return out({ ok: 1 });
    }
    case "revoke": {
      const r = db.doc(`o/${b.id}`), o = (await r.get()).data(); if (!o) throw E(404, "Order not found");
      await r.update({ s: "x", xa: now() }); await down(o.u); return out({ ok: 1 });
    }
  }
  throw E(400, "Bad request");
});