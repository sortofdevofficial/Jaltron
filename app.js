import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import { getFirestore, doc, setDoc, getDoc, getDocs, updateDoc, deleteDoc, addDoc, collection, query, where, orderBy, limit, onSnapshot, arrayUnion, arrayRemove, deleteField, increment } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";
import { COLORS, SYS, esc, md, svg, icons, pdf, tidy, cut, first, EMOJI, SYMS } from "./lib.js";
import { PLANS, PAY, EXTS, checkFile, awUpload, awDelete, fileUrl, kb } from "./plans.js";

const app = initializeApp({
  apiKey: "AIzaSyDlqQYIPue53vx1tpm7-DYYKMZB4OatiDg", authDomain: "jaltron0.firebaseapp.com", projectId: "jaltron0",
  storageBucket: "jaltron0.firebasestorage.app", messagingSenderId: "934608488435", appId: "1:934608488435:web:6247557aea521bad96f486"
});
const auth = getAuth(app), db = getFirestore(app);
const $ = (id) => document.getElementById(id);
const now = () => Math.floor(Date.now() / 1000);
const fmt = (t) => (t ? new Date(t * 1000).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "");
const clean = (s) => String(s).trim().replace(/[^a-zA-Z0-9_]/g, "").toLowerCase();
let tt; const toast = (m) => { const t = $("toast"); t.textContent = m; t.classList.add("show"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("show"), 2800); };
icons();

let me, prof;
let scope = "me", workspaces = [], notes = [], tasks = [], cards = [], teamMsgs = [], chats = [], chatId = null, msgs = [];
let unsubs = [], topUnsubs = [], editing = null, editCol = COLORS[0], editImg = "";
const running = new Set();
const base = () => (scope === "me" ? doc(db, "u", me.uid) : doc(db, "w", scope));
const curWs = () => workspaces.find((w) => w.id === scope);
const chatCol = () => collection(db, "u", me.uid, "c");

async function api(payload) {
  const r = await fetch("/api/jaltron", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  const d = await r.json(); if (!r.ok) throw new Error(d.error || "Request failed"); return d;
}
const plan = () => PLANS[prof?.plan] || PLANS.free;
const exportPdf = (t, b, c) => pdf(t, b, c, !plan().pr);
async function ai(prompt, system = SYS) {
  const d = today(), n = prof.aid === d ? prof.ain || 0 : 0;
  if (n >= plan().ai) throw new Error(`Daily AI limit reached (${plan().ai}). Upgrade on the Plans page.`);
  prof.aid = d; prof.ain = n + 1; updateDoc(doc(db, "u", me.uid), { aid: d, ain: n + 1 }).catch(() => {}); renderPlans();
  const r = await api({ prompt, system }); r.reply = tidy(r.reply); return r;
}
let editFiles = [], newFiles = [], rmFiles = [];

function ask(title, ph = "", val = "", must = false) {
  return new Promise((res) => {
    const d = $("d-ask"); $("q-title").textContent = title; $("q-in").value = val; $("q-in").placeholder = ph;
    $("q-x").classList.toggle("hidden", must); d.oncancel = (e) => must && e.preventDefault();
    d.returnValue = ""; d.onclose = () => res(d.returnValue === "ok" ? $("q-in").value.trim() : "");
    d.showModal(); $("q-in").focus();
  });
}

// ---------- auth ----------
$("a-google").onclick = () => signInWithPopup(auth, new GoogleAuthProvider()).catch((e) => toast(e.message.replace("Firebase:", "").trim()));
$("logout").onclick = () => signOut(auth);

const freeUn = async (un) => (await getDocs(query(collection(db, "u"), where("un", "==", un), limit(1)))).empty;
async function ensureUser(u) {
  const ref = doc(db, "u", u.uid), s = await getDoc(ref);
  if (s.exists()) prof = s.data();
  else {
    prof = { un: "", ts: now(), p: { th: "dark", ac: COLORS[0] } };
    await setDoc(ref, prof);
  }
  prof.p = prof.p || { th: "dark", ac: COLORS[0] };
  while (!prof.un) {
    const v = clean(await ask("Choose a username", "letters, numbers, _", "", true));
    if (v.length < 3) toast("At least 3 characters"); else if (!(await freeUn(v))) toast("That one is taken"); else { prof.un = v; await updateDoc(ref, { un: v }); }
  }
  paint(); renderPlans();
  if (!prof.ph) await openPhoto(true);
}

onAuthStateChanged(auth, async (u) => {
  me = u; $("auth").classList.toggle("hidden", !!u); $("app").classList.toggle("hidden", !u);
  [...unsubs, ...topUnsubs].forEach((f) => f()); unsubs = []; topUnsubs = [];
  if (!u) return;
  await ensureUser(u);
  topUnsubs.push(onSnapshot(query(collection(db, "w"), where("m", "array-contains", u.uid)), (s) => {
    workspaces = s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.ts - b.ts);
    if (scope !== "me" && !curWs()) { setScope("me"); return; } renderWs(); home();
  }));
  topUnsubs.push(onSnapshot(query(chatCol(), orderBy("ts", "desc"), limit(80)), (s) => {
    chats = s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.up || b.ts) - (a.up || a.ts)); renderChatList(); home();
  }));
  newChat(); setScope("me"); go("home");
});

// ---------- appearance / settings ----------
function setAv(el) { const ok = prof.ph && prof.ph !== "0"; el.style.backgroundImage = ok ? `url(${prof.ph})` : ""; el.textContent = ok ? "" : prof.un[0]?.toUpperCase() || "?"; }
function paint() {
  document.documentElement.style.setProperty("--accent", prof.p.ac);
  $("me-un").textContent = prof.un; setAv($("me-av")); setAv($("st-av")); $("st-ph-rm").classList.toggle("hidden", !(prof.ph && prof.ph !== "0")); $("st-un").value = prof.un;
  $("st-ac").innerHTML = COLORS.map((c) => `<span class="sw ${c === prof.p.ac ? "on" : ""}" style="background:${c}" data-c="${c}"></span>`).join("");
}
const pref = (k, v) => { prof.p[k] = v; paint(); updateDoc(doc(db, "u", me.uid), { ["p." + k]: v }); };
$("st-ac").onclick = (e) => e.target.dataset.c && pref("ac", e.target.dataset.c);
$("st-un-go").onclick = async () => {
  const un = clean($("st-un").value); if (un === prof.un) return;
  if (un.length < 3) return toast("At least 3 characters"); if (!(await freeUn(un))) return toast("That one is taken");
  await updateDoc(doc(db, "u", me.uid), { un }); prof.un = un; paint(); toast("Username updated");
};

// ---------- navigation / home ----------
function go(p) {
  document.querySelectorAll("#nav button").forEach((b) => b.classList.toggle("on", b.dataset.p === p));
  document.querySelectorAll(".panel").forEach((x) => x.classList.toggle("on", x.id === "p-" + p));
  if (p === "home") home();
  if (p === "plans") renderPlans();
}
$("nav").onclick = (e) => { const b = e.target.closest("button"); b && go(b.dataset.p); };
$("tray").onclick = () => go("tasks");
document.querySelectorAll("[data-go]").forEach((b) => (b.onclick = () => { const a = b.dataset.go; if (a === "note") { go("notes"); openEditor(null); } else if (a === "chat") { newChat(); go("chat"); $("c-in").focus(); } else if (a === "card") { go("board"); openCard(null); } else go("tasks"); }));
function home() {
  if (!prof) return; const h = new Date().getHours();
  $("h-hi").textContent = `Good ${h < 12 ? "morning" : h < 18 ? "afternoon" : "evening"}, ${prof.un}`;
  $("h-sub").textContent = curWs() ? `Workspace: ${curWs().n}` : "Your personal workspace";
  const open = tasks.filter((t) => t.s === "r").length;
  $("h-stats").innerHTML = [[notes.length, "Notes"], [cards.filter((c) => c.s !== 2).length, "Open cards"], [chats.length, "AI chats"], [open, "Tasks running"], [workspaces.length, "Workspaces"], [plan().n, "Plan"]].map(([a, b]) => `<div class="stat"><b>${a}</b><span>${b}</span></div>`).join("");
  $("h-recent").innerHTML = noteCards(notes.slice(0, 6));
  $("h-due").innerHTML = cards.filter((c) => c.s !== 2 && c.du).sort((a, b) => a.du.localeCompare(b.du)).slice(0, 5).map((c) => `<div class="duei" data-id="${c.id}"><span class="dot" style="background:${PC[c.p]}"></span><b>${esc(c.t)}</b><small class="${c.du < today() ? "od" : ""}">${c.du}</small></div>`).join("") || '<p class="muted">Nothing due. Add due dates on the Board.</p>';
}

// ---------- workspaces ----------
const hue = (s) => [...s].reduce((x, c) => x + c.charCodeAt(0) * 7, 0) % 360;
function renderWs() {
  const w = curWs();
  $("rail").innerHTML = `<button class="wi ${scope === "me" ? "on" : ""}" data-w="me" title="Personal">${svg("home")}</button><span class="rsep"></span>` + workspaces.map((x) => `<button class="wi ${x.id === scope ? "on" : ""}" data-w="${x.id}" title="${esc(x.n)}" style="--w:hsl(${hue(x.id)} 75% 58%)">${esc(x.n.slice(0, 2).toUpperCase())}</button>`).join("") + `<button class="wi add" id="ws-new" title="New workspace">${svg("plus")}</button>`;
  $("wh-n").textContent = w ? w.n : "Personal"; $("wh-s").textContent = w ? `${w.m.length} member${w.m.length === 1 ? "" : "s"}` : "Just you";
  $("ws-title").textContent = w ? w.n : "Notes"; $("ws-people").classList.toggle("hidden", !w);
  document.querySelectorAll(".ws-only").forEach((b) => b.classList.toggle("hidden", !w)); $("t-sub").textContent = w ? `${w.m.length} member${w.m.length === 1 ? "" : "s"}` : "";
}
$("rail").onclick = (e) => { const b = e.target.closest("button"); if (b) b.id === "ws-new" ? newWs() : setScope(b.dataset.w); };
async function newWs() {
  const lim = plan().ws; if (workspaces.filter((w) => w.o === me.uid).length >= lim) return toast(`Your plan allows ${lim} workspace${lim > 1 ? "s" : ""} — see Plans`);
  const n = await ask("Name your workspace", "e.g. Study group"); if (!n) return;
  const r = await addDoc(collection(db, "w"), { n: n.slice(0, 40), o: me.uid, m: [me.uid], mu: { [me.uid]: prof.un }, ts: now() }); setScope(r.id); toast("Workspace created");
}
function setScope(id) {
  unsubs.forEach((f) => f()); unsubs = []; scope = id; notes = []; tasks = []; cards = []; teamMsgs = []; renderWs(); renderNotes(); renderTasks(); renderTeam(); renderBoard();
  unsubs.push(onSnapshot(query(collection(base(), "n"), orderBy("ts", "desc"), limit(200)), (s) => { notes = s.docs.map((d) => ({ id: d.id, ...d.data() })); renderNotes(); home(); }, (e) => toast(e.message)));
  unsubs.push(onSnapshot(query(collection(base(), "t"), orderBy("ts", "desc"), limit(40)), (s) => { tasks = s.docs.map((d) => ({ id: d.id, ...d.data() })); renderTasks(); home(); }));
  unsubs.push(onSnapshot(query(collection(base(), "k"), orderBy("ts", "desc"), limit(300)), (s) => { cards = s.docs.map((d) => ({ id: d.id, ...d.data() })); renderBoard(); home(); }));
  if (id !== "me") unsubs.push(onSnapshot(query(collection(base(), "c"), orderBy("ts", "asc"), limit(150)), (s) => { teamMsgs = s.docs.map((d) => d.data()); renderTeam(); }));
  if (id === "me" && document.querySelector("#nav .on")?.dataset.p === "team") go("notes");
}
function openMembers() {
  const w = curWs(), owner = w.o === me.uid; $("m-title").textContent = w.n;
  $("m-list").innerHTML = w.m.map((u) => `<div class="mem"><span class="av">${esc((w.mu[u] || "?")[0].toUpperCase())}</span><b>${esc(w.mu[u] || "member")}${u === w.o ? " · owner" : ""}</b>${owner && u !== w.o ? `<button class="btn sm danger" data-rm="${u}">Remove</button>` : ""}</div>`).join("");
  $("m-leave").textContent = owner ? "Delete workspace" : "Leave"; $("m-ren").classList.toggle("hidden", !owner); if (!$("d-mem").open) $("d-mem").showModal();
}
$("ws-people").onclick = openMembers; $("m-close").onclick = () => $("d-mem").close();
$("m-list").onclick = async (e) => { const u = e.target.dataset.rm; if (u) { await updateDoc(base(), { m: arrayRemove(u), ["mu." + u]: deleteField() }); setTimeout(openMembers, 400); } };
$("m-inv").onclick = async () => {
  const un = clean($("m-un").value); if (!un) return;
  const s = await getDocs(query(collection(db, "u"), where("un", "==", un), limit(1))); if (s.empty) return toast("No user with that username");
  await updateDoc(base(), { m: arrayUnion(s.docs[0].id), ["mu." + s.docs[0].id]: un }); $("m-un").value = ""; toast(un + " added"); setTimeout(openMembers, 400);
};
$("m-leave").onclick = async () => {
  const w = curWs();
  if (w.o === me.uid) { if (!confirm("Delete this workspace for everyone?")) return; await deleteDoc(doc(db, "w", w.id)); }
  else await updateDoc(doc(db, "w", w.id), { m: arrayRemove(me.uid), ["mu." + me.uid]: deleteField() });
  $("d-mem").close(); setScope("me");
};

// ---------- notes ----------
const cover = (n) => { const im = (n.fl || []).find((f) => f.t?.startsWith("image/")); return n.img || (im ? fileUrl(im.i) : ""); };
function noteCards(list) {
  return list.length ? list.map((n) => { const c = cover(n), fl = n.fl || [];
    return `<div class="note" data-id="${n.id}" style="--c:${n.col || COLORS[0]}">${c ? `<img src="${esc(c)}" alt="" loading="lazy" />` : ""}<h4>${n.pin ? svg("pin").replace("<svg", '<svg style="width:14px;height:14px"') + " " : ""}${esc(n.ic || "")} ${esc(n.t)}</h4><div class="b">${md(n.b.slice(0, 700))}</div>${fl.length ? `<div class="chips">${fl.slice(0, 3).map((f) => `<span>${svg("file")}${esc(f.n)}</span>`).join("")}${fl.length > 3 ? `<span>+${fl.length - 3}</span>` : ""}</div>` : ""}<div class="f">${n.tag === "ai" ? '<span class="tag">AI</span>' : ""}${(n.tg || []).map((t) => `<span class="tag">#${esc(t)}</span>`).join("")}<span style="margin-left:auto">${n.by ? esc(n.by) + " · " : ""}${fmt(n.ed || n.ts)}</span></div></div>`; }).join("") : `<p class="muted">Nothing here yet.</p>`;
}
function renderNotes() {
  const q = $("n-search").value.toLowerCase(), f = $("n-filter").value;
  $("notes").innerHTML = noteCards(notes.filter((n) => (f === "all" || (f === "pin" ? n.pin : n.tag === f)) && (n.t + n.b + (n.tg || []).join(" ")).toLowerCase().includes(q)).sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || b.ts - a.ts));
}
$("n-search").oninput = $("n-filter").onchange = renderNotes;
for (const id of ["notes", "h-recent"]) $(id).onclick = (e) => { const c = e.target.closest(".note"); c && openReader(c.dataset.id); };
$("n-new").onclick = () => openEditor(null);
$("n-ai").onclick = async () => {
  const t = await ask("What should Jaltron write notes about?", "e.g. Photosynthesis"); if (!t) return; toast("Writing…");
  const b = base();
  try { const r = await ai(`Write clear, well-structured notes about: ${t}`); await addDoc(collection(b, "n"), { t: t.slice(0, 80), b: cut(r.reply, 8000), tag: "ai", col: COLORS[3], ts: now(), by: "Jaltron" }); } catch (e) { toast(e.message); }
};
const paintCols = () => ($("e-col").innerHTML = COLORS.map((c) => `<span class="sw ${c === editCol ? "on" : ""}" style="background:${c}" data-c="${c}"></span>`).join(""));
$("e-col").onclick = (e) => { if (e.target.dataset.c) { editCol = e.target.dataset.c; paintCols(); } };
function openEditor(id) {
  editing = id ? notes.find((n) => n.id === id) : null; const n = editing || {};
  $("e-ic").value = n.ic || ""; $("e-t").value = n.t || ""; $("e-b").value = n.b || ""; $("e-tg").value = (n.tg || []).join(", "); $("e-pin").checked = !!n.pin; $("e-img").value = "";
  editCol = n.col || COLORS[0]; editImg = n.img || ""; paintCols(); $("e-img-rm").classList.toggle("hidden", !editImg); $("e-del").classList.toggle("hidden", !editing); $("e-pv").classList.add("hidden"); $("e-b").classList.remove("hidden"); editFiles = [...(n.fl || [])]; newFiles = []; rmFiles = []; $("e-file").value = ""; paintFiles(); $("d-note").showModal();
}
$("e-img-rm").onclick = () => { editImg = ""; $("e-img-rm").classList.add("hidden"); }; $("e-cancel").onclick = () => $("d-note").close();
document.querySelectorAll("[data-ai]").forEach((b) => (b.onclick = async () => {
  const body = $("e-b").value.trim(); if (!body) return toast("Write something first"); b.disabled = true;
  try { $("e-b").value = (await ai(`${b.dataset.ai}\n\nNOTE:\n${body}`, SYS + " Return only the resulting note text.")).reply; } catch (e) { toast(e.message); }
  b.disabled = false;
}));
$("e-save").onclick = async () => {
  const t = $("e-t").value.trim() || "Untitled", b = $("e-b").value.trim(); if (!b && t === "Untitled" && !newFiles.length && !editFiles.length) return; $("e-save").disabled = true; const up = [], gone = mineRm();
  try {
    const f = $("e-img").files[0];
    if (f) { const b64 = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(",")[1]); r.onerror = no; r.readAsDataURL(f); }); editImg = (await api({ action: "upload_image", imageBase64: b64 })).url || ""; }
    for (const x of newFiles) up.push({ i: await awUpload(x), n: x.name.slice(0, 80), s: x.size, t: x.type, u: me.uid });
    const d = { t: cut(t, 80), b: cut(b, 8000), col: editCol, ic: first($("e-ic").value), pin: $("e-pin").checked, img: editImg, fl: [...editFiles.filter((x) => !rmFiles.includes(x.i)), ...up], tg: $("e-tg").value.split(",").map((x) => x.trim().replace(/^#/, "")).filter(Boolean).slice(0, 6) };
    if (editing) await updateDoc(doc(base(), "n", editing.id), { ...d, ed: now() }); else await addDoc(collection(base(), "n"), { ...d, tag: "self", ts: now(), by: prof.un });
    rmFiles.forEach((x) => awDelete(x)); bump(up.length - gone.length, up.reduce((a, x) => a + x.s, 0) - gone.reduce((a, x) => a + x.s, 0));
    $("d-note").close(); toast("Saved");
  } catch (e) { up.forEach((x) => awDelete(x.i)); toast(e.message); }
  $("e-save").disabled = false;
};
$("e-del").onclick = async () => {
  if (!confirm("Delete this note?")) return; const fl = editing.fl || [], mine = fl.filter((f) => f.u === me.uid);
  await deleteDoc(doc(base(), "n", editing.id)); fl.forEach((f) => awDelete(f.i)); bump(-mine.length, -mine.reduce((a, f) => a + f.s, 0)); $("d-note").close();
};

// ---------- attachments (Appwrite) ----------
const mineRm = () => editFiles.filter((f) => rmFiles.includes(f.i) && f.u === me.uid);
const use = () => ({ c: (prof.fu || 0) - mineRm().length + newFiles.length, b: (prof.fb || 0) - mineRm().reduce((a, f) => a + f.s, 0) + newFiles.reduce((a, f) => a + f.size, 0) });
const bump = (c, b) => { if (!c && !b) return; prof.fu = Math.max(0, (prof.fu || 0) + c); prof.fb = Math.max(0, (prof.fb || 0) + b); renderPlans(); updateDoc(doc(db, "u", me.uid), { fu: increment(c), fb: increment(b) }).catch(() => {}); };
function paintFiles() {
  const p = plan(), u = use(), x = (a, v) => `<button class="icon" ${a}="${v}">${svg("x")}</button>`;
  $("e-files").innerHTML = editFiles.filter((f) => !rmFiles.includes(f.i)).map((f) => `<span class="fc"><a href="${fileUrl(f.i)}" target="_blank" rel="noopener">${svg("file")}${esc(f.n)} · ${kb(f.s)}</a>${x("data-rf", f.i)}</span>`).join("") + newFiles.map((f, i) => `<span class="fc new">${svg("file")}${esc(f.name)} · ${kb(f.size)}${x("data-nf", i)}</span>`).join("");
  $("e-hint").textContent = `${EXTS} · max ${p.mb} MB each · ${u.c}/${p.files} files · ${kb(u.b)} of ${p.tot} MB used`;
}
$("e-file").onchange = (e) => {
  const q = [];
  for (const f of e.target.files) { const err = checkFile(f, plan(), { c: use().c + q.length, b: use().b + q.reduce((a, x) => a + x.size, 0) }); if (err) { toast(err); break; } q.push(f); }
  newFiles.push(...q); e.target.value = ""; paintFiles();
};
$("e-files").onclick = (e) => { const r = e.target.closest("[data-rf]")?.dataset.rf, n = e.target.closest("[data-nf]")?.dataset.nf; if (r) rmFiles.push(r); if (n !== undefined) newFiles.splice(+n, 1); paintFiles(); };
$("e-pdf").onclick = () => exportPdf($("e-t").value.trim() || "Untitled", $("e-b").value, editCol);

// ---------- AI chats (auto-saved) ----------
const SUGG = ["Plan my week", "Explain a topic simply", "Draft a business idea", "Make a study schedule"];
function renderChatList() {
  $("c-list").innerHTML = chats.map((c) => `<div class="ci ${c.id === chatId ? "on" : ""}" data-id="${c.id}"><b>${esc(c.t)}</b><small>${fmt(c.up || c.ts)}</small><span class="acts"><button class="icon" data-ren="${c.id}">${svg("edit")}</button><button class="icon" data-rm="${c.id}">${svg("trash")}</button></span></div>`).join("") || `<p class="muted" style="padding:.5rem">No chats yet.</p>`;
  const c = chats.find((x) => x.id === chatId);
  $("c-title").textContent = c ? c.t : "New chat"; $("c-meta").textContent = c ? `Created ${fmt(c.ts)} · ${c.m.length} messages` : "Start typing below";
  $("c-ren").classList.toggle("hidden", !c); $("c-del").classList.toggle("hidden", !c);
}
function renderChat() {
  const box = $("c-box");
  box.innerHTML = msgs.length ? msgs.map((x, i) => x.r === "u" || x.r === "user" ? `<div class="m me"><div class="bubble">${esc(x.m)}</div></div>` : `<div class="m"><div class="bubble ${x.x ? "typing" : ""}">${x.x ? "Thinking…" : md(x.m)}</div>${x.x ? "" : `<small><a data-cp="${i}">Copy</a> · <a data-sn="${i}">Save as note</a> · <a data-pf="${i}">PDF</a>${i === msgs.length - 1 ? ` · <a data-rg="1">Regenerate</a>` : ""}</small>`}</div>`).join("")
    : `<div class="empty"><h3>How can I help?</h3><div class="sug">${SUGG.map((s) => `<button>${s}</button>`).join("")}</div></div>`;
  box.scrollTop = box.scrollHeight;
}
function newChat() { chatId = null; msgs = []; renderChat(); renderChatList(); }
function openChat(id) { const c = chats.find((x) => x.id === id); if (!c) return; chatId = id; msgs = c.m.map((x) => ({ ...x })); renderChat(); renderChatList(); }
$("c-new").onclick = newChat;
$("c-list").onclick = async (e) => {
  const rn = e.target.closest("[data-ren]")?.dataset.ren, rm = e.target.closest("[data-rm]")?.dataset.rm;
  if (rn) { const c = chats.find((x) => x.id === rn), v = await ask("Rename chat", "", c.t); if (v) updateDoc(doc(chatCol(), rn), { t: v.slice(0, 60) }); }
  else if (rm) { if (confirm("Delete this chat?")) { await deleteDoc(doc(chatCol(), rm)); if (rm === chatId) newChat(); } }
  else { const c = e.target.closest(".ci"); c && openChat(c.dataset.id); }
};
$("c-ren").onclick = async () => { const v = await ask("Rename chat", "", $("c-title").textContent); if (v) updateDoc(doc(chatCol(), chatId), { t: v.slice(0, 60) }); };
$("c-del").onclick = async () => { if (confirm("Delete this chat?")) { const id = chatId; newChat(); await deleteDoc(doc(chatCol(), id)); } };
$("c-box").onclick = async (e) => {
  if (e.target.closest(".sug button")) { $("c-in").value = e.target.textContent; return sendChat(); }
  if (e.target.dataset.cp) { navigator.clipboard.writeText(msgs[e.target.dataset.cp].m); return toast("Copied"); }
  if (e.target.dataset.pf) { const m = msgs[e.target.dataset.pf].m; return exportPdf(m.split("\n")[0].replace(/[#*]/g, "").trim().slice(0, 60) || "Jaltron", m); }
  if (e.target.dataset.rg) { const u = msgs[msgs.length - 2]; if (u) { msgs.splice(-2); $("c-in").value = u.m; return sendChat(); } }
  const i = e.target.dataset.sn; if (i === undefined) return; const m = msgs[i];
  await addDoc(collection(base(), "n"), { t: m.m.split("\n")[0].replace(/[#*]/g, "").slice(0, 60) || "AI note", b: cut(m.m, 8000), tag: "ai", col: COLORS[3], ts: now(), by: "Jaltron" }); toast("Saved to notes");
};
async function persist() {
  const m = msgs.filter((x) => !x.x).slice(-60).map((x) => ({ r: x.r, m: x.m.slice(0, 6000) }));
  if (!chatId) chatId = (await addDoc(chatCol(), { t: (m.find((x) => x.r === "u")?.m || "New chat").slice(0, 40), m, ts: now(), up: now() })).id;
  else await updateDoc(doc(chatCol(), chatId), { m, up: now() });
}
async function sendChat() {
  const text = $("c-in").value.trim(); if (!text || $("c-send").disabled) return;
  $("c-in").value = ""; msgs.push({ r: "u", m: text }); const typing = { r: "a", x: 1 }; msgs.push(typing); renderChat(); $("c-send").disabled = true;
  const id = chatId;
  try {
    const hist = msgs.filter((x) => !x.x).slice(-9, -1).map((x) => (x.r === "a" || x.r === "ai" ? "Assistant: " : "User: ") + x.m.slice(0, 800)).join("\n");
    const ctx = $("c-ctx").checked ? "\n\nUSER NOTES (context):\n" + notes.slice(0, 15).map((n) => `- ${n.t}: ${n.b.slice(0, 250)}`).join("\n") : "";
    const r = await ai(`${hist ? "Conversation so far:\n" + hist + "\n\n" : ""}${ctx}\n\nUser: ${text}`);
    msgs.splice(msgs.indexOf(typing), 1, { r: "a", m: r.reply });
  } catch (e) { msgs.splice(msgs.indexOf(typing), 1, { r: "a", m: "Error: " + e.message }); }
  $("c-send").disabled = false; if (chatId === id) { renderChat(); persist().catch(() => {}); }
}
$("c-send").onclick = sendChat;
$("c-in").onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendChat(); } };

// ---------- team chat ----------
function renderTeam() {
  const box = $("t-box");
  box.innerHTML = teamMsgs.map((x) => x.uid === me?.uid ? `<div class="m me"><div class="bubble">${esc(x.m)}</div><small>${fmt(x.ts)}</small></div>` : `<div class="m"><div class="bubble">${x.ai ? md(x.m) : esc(x.m)}</div><small>${esc(x.u)} · ${fmt(x.ts)}</small></div>`).join("") || `<div class="empty"><h3>No messages yet</h3></div>`;
  box.scrollTop = box.scrollHeight;
}
async function sendTeam(force) {
  let t = $("t-in").value.trim(); if (!t) return; const wantsAi = force || /^@ai\b/i.test(t); t = t.replace(/^@ai\b\s*/i, "") || t; $("t-in").value = "";
  const col = collection(base(), "c"); await addDoc(col, { m: t, u: prof.un, uid: me.uid, ts: now() }); if (!wantsAi) return;
  try {
    const hist = teamMsgs.slice(-10).map((x) => `${x.u}: ${x.m.slice(0, 500)}`).join("\n");
    const r = await ai(`Team chat so far:\n${hist}\n\nReply helpfully and concisely to ${prof.un}: ${t}`);
    await addDoc(col, { m: r.reply.slice(0, 4000), u: "Jaltron", uid: "ai", ai: 1, ts: now() });
  } catch (e) { toast(e.message); }
}
$("t-send").onclick = () => sendTeam(false); $("t-ai").onclick = () => sendTeam(true);
$("t-in").onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendTeam(false); } };

// ---------- background tasks ----------
const PRE = { plan: "Create a detailed, actionable plan for: ", research: "Research and give a structured overview of: ", write: "Write a polished draft for: ", custom: "" };
function tray() {
  const n = running.size; $("tray").classList.toggle("hidden", !n); $("tray-t").textContent = `${n} task${n === 1 ? "" : "s"} running`;
  $("nav-badge").classList.toggle("hidden", !n); $("nav-badge").textContent = n;
}
async function runTask(ref, notesCol, p, keep) {
  running.add(ref.id); tray();
  try {
    const r = await ai(PRE[p.type] + p.text);
    await updateDoc(ref, { s: "d", o: cut(r.reply, 8000), dn: now() });
    if (keep) await addDoc(notesCol, { t: p.text.slice(0, 70), b: cut(r.reply, 8000), tag: "ai", col: COLORS[2], ts: now(), by: "Jaltron" });
    toast("Task finished: " + p.text.slice(0, 30)); if (document.hidden && window.Notification?.permission === "granted") new Notification("Jaltron", { body: "Finished: " + p.text.slice(0, 60) });
  } catch (e) { await updateDoc(ref, { s: "e", o: e.message }).catch(() => {}); }
  running.delete(ref.id); tray();
}
$("k-run").onclick = async () => {
  const text = $("k-p").value.trim(); if (!text) return toast("Describe the task first"); window.Notification?.requestPermission?.(); $("k-p").value = "";
  const b = base(), type = $("k-type").value, ref = await addDoc(collection(b, "t"), { p: text.slice(0, 300), k: type, s: "r", ts: now(), by: prof.un });
  runTask(ref, collection(b, "n"), { text, type }, $("k-note").checked); toast("Running in the background");
};
function renderTasks() {
  $("k-list").innerHTML = tasks.map((t) => { const st = t.s === "r" && !running.has(t.id) && now() - t.ts > 180 ? "e" : t.s;
    return `<div class="task"><div class="top"><b>${esc(t.p)}</b><span class="st ${st}">${st === "r" ? "Running…" : st === "d" ? "Done" : "Failed"}</span></div><small class="muted">${esc(t.k)} · ${esc(t.by || "")} · ${fmt(t.ts)}</small>
    ${t.s === "d" ? `<details><summary>View result</summary><div class="bubble">${md(t.o)}</div></details>` : ""}
    <div class="row" style="margin-top:.6rem">${st === "e" ? `<button class="btn sm" data-rt="${t.id}">${svg("redo")}Retry</button>` : ""}${t.s === "d" ? `<button class="btn sm" data-sv="${t.id}">Save as note</button>` : ""}<button class="btn sm danger" data-dl="${t.id}">Delete</button></div></div>`; }).join("") || `<p class="muted">No tasks yet.</p>`;
}
$("k-list").onclick = async (e) => {
  const g = (k) => e.target.closest(`[data-${k}]`)?.dataset[k], rt = g("rt"), sv = g("sv"), dl = g("dl");
  if (dl) deleteDoc(doc(base(), "t", dl));
  if (sv) { const t = tasks.find((x) => x.id === sv); await addDoc(collection(base(), "n"), { t: t.p.slice(0, 70), b: t.o, tag: "ai", col: COLORS[2], ts: now(), by: "Jaltron" }); toast("Saved to notes"); }
  if (rt) { const t = tasks.find((x) => x.id === rt), ref = doc(base(), "t", rt); await updateDoc(ref, { s: "r", ts: now() }); runTask(ref, collection(base(), "n"), { text: t.p, type: t.k }, false); }
};
setInterval(() => me && renderTasks(), 60000);

// ---------- summarizer ----------
const MODES = { b: "Summarize into clear bullet points and list key terms.", f: "Turn this into 5 exam flashcards (Q & A).", a: "Turn this into a structured action plan with priorities and next steps.", e: "Explain this simply, as if to a 12-year-old." };
let lastSum = "";
$("s-go").onclick = async () => {
  const t = $("s-in").value.trim(); if (t.length < 20) return toast("Paste a bit more text"); $("s-go").disabled = true;
  try { lastSum = (await ai(`${MODES[$("s-mode").value]}\n\nTEXT:\n${t.slice(0, 12000)}`)).reply; $("s-out").innerHTML = md(lastSum); $("s-out").classList.remove("hidden"); $("s-save").classList.remove("hidden"); $("s-pdf").classList.remove("hidden"); } catch (e) { toast(e.message); }
  $("s-go").disabled = false;
};
$("s-pdf").onclick = () => exportPdf("Summary", lastSum);
$("s-save").onclick = async () => { await addDoc(collection(base(), "n"), { t: "Summary: " + $("s-in").value.trim().slice(0, 40), b: lastSum, tag: "ai", col: COLORS[1], ts: now(), by: "Jaltron" }); toast("Saved to notes"); };

// ---------- board ----------
const COLS = ["To do", "In progress", "Done"], PR = ["Low", "Medium", "High"], PC = ["#10b981", "#f59e0b", "#ef4444"];
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
let editCard = null;
function renderBoard() {
  const q = $("b-q").value.toLowerCase();
  $("kan").innerHTML = COLS.map((n, s) => {
    const l = cards.filter((c) => c.s === s && (c.t + (c.d || "")).toLowerCase().includes(q)).sort((a, b) => b.p - a.p || b.ts - a.ts);
    return `<div class="col2" data-s="${s}"><div class="ch"><b>${n}</b><span class="badge2">${l.length}</span></div>${l.map((c) => `<div class="kc" draggable="true" data-id="${c.id}" style="--p:${PC[c.p]}"><div class="kt">${esc(c.t)}</div>${c.d ? `<div class="muted kd">${esc(c.d.slice(0, 80))}</div>` : ""}<div class="kf"><span>${PR[c.p]}</span>${c.du ? `<span class="${c.du < today() && c.s !== 2 ? "od" : ""}">${svg("clock").replace("<svg", '<svg style="width:12px;height:12px"')}${c.du.slice(5)}</span>` : ""}${c.as ? `<span class="av sm">${esc(c.as[0].toUpperCase())}</span>` : ""}</div></div>`).join("") || '<p class="muted">Empty</p>'}</div>`;
  }).join("");
}
$("b-q").oninput = renderBoard; $("b-new").onclick = () => openCard(null);
$("kan").ondragstart = (e) => { const k = e.target.closest(".kc"); k && e.dataTransfer.setData("text", k.dataset.id); };
$("kan").ondragover = (e) => e.preventDefault();
$("kan").ondrop = (e) => { const c = e.target.closest(".col2"), id = e.dataTransfer.getData("text"); if (c && id) updateDoc(doc(base(), "k", id), { s: +c.dataset.s }); };
$("kan").onclick = (e) => { const k = e.target.closest(".kc"); k && openCard(k.dataset.id); };
$("h-due").onclick = (e) => { const k = e.target.closest(".duei"); if (k) { go("board"); openCard(k.dataset.id); } };
function openCard(id) {
  editCard = id ? cards.find((c) => c.id === id) : null; const c = editCard || {}, w = curWs();
  $("b-t").value = c.t || ""; $("b-d").value = c.d || ""; $("b-s").value = c.s ?? 0; $("b-p").value = c.p ?? 1; $("b-du").value = c.du || "";
  $("b-as").classList.toggle("hidden", !w); $("b-as").innerHTML = `<option value="">Unassigned</option>` + (w ? Object.values(w.mu).map((u) => `<option ${u === c.as ? "selected" : ""}>${esc(u)}</option>`).join("") : "");
  $("b-del").classList.toggle("hidden", !editCard); $("b-split").classList.toggle("hidden", !editCard); $("d-card").showModal();
}
$("b-x").onclick = () => $("d-card").close();
$("b-save").onclick = async () => {
  const t = $("b-t").value.trim(); if (!t) return toast("Give the card a title");
  const d = { t: t.slice(0, 80), d: $("b-d").value.trim().slice(0, 1000), s: +$("b-s").value, p: +$("b-p").value, du: $("b-du").value, as: $("b-as").value };
  if (editCard) await updateDoc(doc(base(), "k", editCard.id), d); else await addDoc(collection(base(), "k"), { ...d, ts: now(), by: prof.un });
  $("d-card").close();
};
$("b-del").onclick = async () => { await deleteDoc(doc(base(), "k", editCard.id)); $("d-card").close(); };
async function aiCards(goal) {
  toast("Planning…"); const col = collection(base(), "k");
  try {
    const r = await ai(`Break this goal into 5-8 concrete tasks. Reply ONLY with a JSON array like [{"t":"short title","p":1}] where p is priority 0-2. Goal: ${goal}`);
    const a = JSON.parse(r.reply.slice(r.reply.indexOf("["), r.reply.lastIndexOf("]") + 1));
    await Promise.all(a.slice(0, 10).map((x) => addDoc(col, { t: String(x.t).slice(0, 80), s: 0, p: Math.min(2, Math.max(0, +x.p || 1)), ts: now(), by: prof.un }))); toast(`${a.length} cards added`);
  } catch { toast("Couldn't plan that, try rewording"); }
}
$("b-ai").onclick = async () => { const g = await ask("What's your goal?", "e.g. Launch my app in 2 weeks"); g && aiCards(g); };
$("b-split").onclick = () => { $("d-card").close(); aiCards(editCard.t + (editCard.d ? ": " + editCard.d : "")); };

// ---------- focus timer ----------
let fT = 1500, fM = 1500, fI = null;
const fPaint = () => { $("f-t").textContent = `${String(Math.floor(fT / 60)).padStart(2, "0")}:${String(fT % 60).padStart(2, "0")}`; $("f-go").innerHTML = svg(fI ? "pause" : "play") + (fI ? "Pause" : "Start"); };
const fStop = () => { clearInterval(fI); fI = null; document.title = "Jaltron"; };
$("f-go").onclick = () => {
  if (fI) fStop(); else { window.Notification?.requestPermission?.(); fI = setInterval(() => { if (--fT <= 0) { fStop(); fT = fM; toast("Time's up! 🎉"); if (window.Notification?.permission === "granted") new Notification("Jaltron", { body: "Focus timer finished" }); } fPaint(); if (fI) document.title = $("f-t").textContent + " · Jaltron"; }, 1000); }
  fPaint();
};
$("f-reset").onclick = () => { fStop(); fT = fM; fPaint(); };
document.querySelectorAll("[data-fm]").forEach((b) => (b.onclick = () => { fStop(); fM = fT = +b.dataset.fm * 60; fPaint(); }));
fPaint();

// ---------- command palette (Ctrl/Cmd+K) ----------
let cmdI = 0, cmdL = [];
const cmdItems = () => [
  ...[["home", "Home"], ["notes", "Notes"], ["board", "Board"], ["chat", "AI Chats"], ["tasks", "Tasks"], ["sum", "Summarizer"], ["plans", "Plans"], ["set", "Settings"]].map(([p, l]) => ({ l: "Go to " + l, f: () => go(p) })),
  { l: "New note", f: () => { go("notes"); openEditor(null); } }, { l: "New card", f: () => { go("board"); openCard(null); } },
  { l: "New AI chat", f: () => { newChat(); go("chat"); } }, { l: "AI plan a goal", f: () => { go("board"); $("b-ai").click(); } },
  ...notes.map((n) => ({ l: "Note: " + n.t, f: () => { go("notes"); openReader(n.id); } })),
  ...cards.map((c) => ({ l: "Card: " + c.t, f: () => { go("board"); openCard(c.id); } })),
  ...chats.map((c) => ({ l: "Chat: " + c.t, f: () => { openChat(c.id); go("chat"); } }))
];
function cmdRender() {
  const q = $("cmd-in").value.toLowerCase(); cmdL = cmdItems().filter((x) => x.l.toLowerCase().includes(q)).slice(0, 9); cmdI = Math.min(cmdI, Math.max(0, cmdL.length - 1));
  $("cmd-l").innerHTML = cmdL.map((x, i) => `<div class="cm ${i === cmdI ? "on" : ""}" data-i="${i}">${esc(x.l)}</div>`).join("") || '<p class="muted" style="padding:.7rem">No matches</p>';
}
const cmdRun = (i) => { $("d-cmd").close(); cmdL[i]?.f(); };
const cmdOpen = () => { $("cmd-in").value = ""; cmdI = 0; cmdRender(); $("d-cmd").showModal(); $("cmd-in").focus(); };
$("cmd-open").onclick = cmdOpen;
document.addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && me) { e.preventDefault(); cmdOpen(); } });
$("cmd-in").oninput = () => { cmdI = 0; cmdRender(); };
$("cmd-in").onkeydown = (e) => {
  if (e.key === "ArrowDown") { e.preventDefault(); cmdI = Math.min(cmdI + 1, cmdL.length - 1); cmdRender(); }
  else if (e.key === "ArrowUp") { e.preventDefault(); cmdI = Math.max(cmdI - 1, 0); cmdRender(); }
  else if (e.key === "Enter") { e.preventDefault(); cmdRun(cmdI); }
};
$("cmd-l").onclick = (e) => { const c = e.target.closest(".cm"); c && cmdRun(+c.dataset.i); };

// ---------- voice, preview, rename ----------
const SR = window.SpeechRecognition || window.webkitSpeechRecognition; let rec;
$("c-mic").onclick = () => {
  if (!SR) return toast("Voice input isn't supported in this browser"); if (rec) return rec.stop();
  rec = new SR(); rec.onresult = (e) => { $("c-in").value += ($("c-in").value ? " " : "") + e.results[0][0].transcript; };
  rec.onend = () => { rec = null; $("c-mic").classList.remove("rec"); }; rec.start(); $("c-mic").classList.add("rec");
};
$("e-pvb").onclick = () => { const on = $("e-pv").classList.contains("hidden"); if (on) $("e-pv").innerHTML = md($("e-b").value); $("e-pv").classList.toggle("hidden", !on); $("e-b").classList.toggle("hidden", on); };
$("m-ren").onclick = async () => { const n = await ask("Rename workspace", "", curWs().n); if (n) { await updateDoc(base(), { n: n.slice(0, 40) }); $("m-title").textContent = n.slice(0, 40); } };

// ---------- profile photo ----------
let photoFile = null, photoFirst = false, photoRes;
const square = async (f) => { const b = await createImageBitmap(f), s = Math.min(b.width, b.height), c = document.createElement("canvas"); c.width = c.height = 256; c.getContext("2d").drawImage(b, (b.width - s) / 2, (b.height - s) / 2, s, s, 0, 0, 256, 256); return c.toDataURL("image/jpeg", 0.88).split(",")[1]; };
const openPhoto = (first) => new Promise((res) => { photoRes = res; photoFirst = first; photoFile = null; $("ph-file").value = ""; setAv($("ph-prev")); $("d-photo").showModal(); });
$("d-photo").onclose = () => { if (photoFirst && !prof.ph) { prof.ph = "0"; updateDoc(doc(db, "u", me.uid), { ph: "0" }); paint(); } photoRes?.(); };
$("ph-file").onchange = (e) => { photoFile = e.target.files[0]; if (photoFile) { $("ph-prev").style.backgroundImage = `url(${URL.createObjectURL(photoFile)})`; $("ph-prev").textContent = ""; } };
$("ph-skip").onclick = () => $("d-photo").close();
$("ph-save").onclick = async () => {
  if (!photoFile) return toast("Pick a photo first"); $("ph-save").disabled = true;
  try { const r = await api({ action: "upload_image", imageBase64: await square(photoFile) }); await updateDoc(doc(db, "u", me.uid), { ph: r.url }); prof.ph = r.url; paint(); $("d-photo").close(); toast("Photo updated"); } catch (e) { toast(e.message); }
  $("ph-save").disabled = false;
};
$("st-ph").onclick = () => openPhoto(false);
$("st-ph-rm").onclick = async () => { await updateDoc(doc(db, "u", me.uid), { ph: "0" }); prof.ph = "0"; paint(); };

// ---------- plans ----------
function renderPlans() {
  if (!prof) return; const p = plan(), keys = Object.keys(PLANS), cur = Math.max(0, keys.indexOf(prof.plan)), used = prof.aid === today() ? prof.ain || 0 : 0;
  const bar = (l, v, m, u = "") => `<div class="use"><div class="row"><b>${l}</b><span class="muted" style="margin-left:auto">${v}${u} / ${m}${u}</span></div><div class="meter"><span style="width:${Math.min(100, (v / m) * 100)}%"></span></div></div>`;
  $("pl-cur").textContent = `You're on ${p.n}. Allowed files: ${EXTS}.`;
  $("pl-use").innerHTML = bar("Attachments", prof.fu || 0, p.files) + bar("File storage", +((prof.fb || 0) / 1048576).toFixed(1), p.tot, " MB") + bar("AI requests today", used, p.ai);
  $("pl-grid").innerHTML = keys.map((k, i) => { const x = PLANS[k], f = [`${x.files} attachments · ${x.mb} MB each`, `${x.tot} MB file storage`, `${x.ai} AI requests / day`, `${x.ws} workspace${x.ws > 1 ? "s" : ""}`, x.pr ? "PDF export, no footer" : "PDF export with footer"];
    return `<div class="plan ${i === cur ? "cur" : ""}" style="--c:${x.c}"><h3>${x.n}</h3><div class="price">${x.pr ? "₹" + x.pr : "Free"}<small>${x.pr ? " / month" : ""}</small></div><ul>${f.map((t) => `<li>${t}</li>`).join("")}</ul><button class="btn ${i > cur ? "primary" : ""} wide" data-pl="${k}" ${i <= cur ? "disabled" : ""}>${i === cur ? "Current plan" : i < cur ? "Included" : "Upgrade"}</button></div>`; }).join("");
}
$("pl-grid").onclick = (e) => { const k = e.target.closest("[data-pl]")?.dataset.pl; if (k) PAY[k] ? window.open(PAY[k], "_blank", "noopener") : toast("Paid plans open soon"); };

// ---------- emoji / symbol pickers ----------
const pick = (id, list, fn) => { $(id).innerHTML = list.map((x) => `<button type="button">${x}</button>`).join(""); $(id).onclick = (e) => e.target.tagName === "BUTTON" && fn(e.target.textContent); };
pick("e-emo", EMOJI, (x) => ($("e-ic").value = x));
pick("e-sym", SYMS, (x) => { const t = $("e-b"); t.setRangeText(x, t.selectionStart, t.selectionEnd, "end"); t.focus(); });

// ---------- reader (paged, PDF-like) ----------
const GAP = 100;
let rd = null, rPage = 0, rPages = 1, rBusy = false, rFs = 1;
const rFlow = () => $("r-flow"), tr = (i) => `translateX(${-i * (rFlow().clientWidth + GAP)}px)`;
function readHtml(n) {
  const c = cover(n), fl = n.fl || [], im = fl.filter((f) => f.t?.startsWith("image/") && fileUrl(f.i) !== c), ot = fl.filter((f) => !f.t?.startsWith("image/"));
  return `${c ? `<img class="rcover" src="${esc(c)}" alt="">` : ""}<h2 class="rt">${esc(n.ic || "")} ${esc(n.t)}</h2><div class="rm">${n.by ? esc(n.by) + " · " : ""}${fmt(n.ed || n.ts)}${(n.tg || []).map((t) => ` · #${esc(t)}`).join("")}</div>${md(n.b)}${im.length + ot.length ? `<h4>Attachments</h4>${im.map((f) => `<img class="rimg" src="${fileUrl(f.i)}" alt="${esc(f.n)}">`).join("")}${ot.map((f) => `<div class="rf"><a href="${fileUrl(f.i)}" target="_blank" rel="noopener">📎 ${esc(f.n)} · ${kb(f.s)}</a></div>`).join("")}` : ""}`;
}
function showPage() {
  rFlow().style.transform = tr(rPage); $("r-pg").textContent = `Page ${rPage + 1} of ${rPages}`; $("r-prog").style.width = ((rPage + 1) / rPages) * 100 + "%";
  $("r-prev").disabled = !rPage; $("r-next").disabled = rPage >= rPages - 1;
}
function paginate(keep) {
  const f = rFlow(), w = f.clientWidth; if (!w) return;
  f.style.transform = "none"; rPages = Math.max(1, Math.round((f.scrollWidth + GAP) / (w + GAP)));
  rPage = keep ? Math.min(rPage, rPages - 1) : 0; showPage();
}
function turn(d) {
  const n = rPage + d; if (rBusy || n < 0 || n >= rPages) return; rBusy = true;
  const leaf = $("r-sheet").cloneNode(true), lf = leaf.firstElementChild;
  leaf.removeAttribute("id"); lf.removeAttribute("id"); leaf.classList.add("leaf"); if (d < 0) lf.style.transform = tr(n);
  $("r-book").append(leaf); if (d > 0) { rPage = n; showPage(); }
  const a = [{ transform: "rotateY(0)", filter: "brightness(1)" }, { transform: "rotateY(-180deg)", filter: "brightness(.7)" }];
  leaf.animate(d > 0 ? a : a.reverse(), { duration: 650, easing: "cubic-bezier(.45,.05,.25,1)", fill: "forwards" }).onfinish = () => { if (d < 0) { rPage = n; showPage(); } leaf.remove(); rBusy = false; };
}
function openReader(id) {
  rd = notes.find((n) => n.id === id); if (!rd) return; rBusy = false;
  $("r-title").textContent = `${rd.ic || ""} ${rd.t}`; $("r-book").style.setProperty("--nc", rd.col || COLORS[0]);
  rFlow().innerHTML = readHtml(rd); $("d-read").showModal(); requestAnimationFrame(() => paginate(false));
}
const fs = (d) => { rFs = Math.min(1.6, Math.max(0.8, rFs + d)); $("r-book").style.setProperty("--rf", rFs); paginate(true); };
$("r-next").onclick = () => turn(1); $("r-prev").onclick = () => turn(-1); $("r-fp").onclick = () => fs(0.1); $("r-fm").onclick = () => fs(-0.1);
$("r-x").onclick = () => $("d-read").close(); $("r-pdf").onclick = () => exportPdf(rd.t, rd.b, rd.col);
$("r-edit").onclick = () => { const id = rd.id; $("d-read").close(); openEditor(id); };
$("d-read").onkeydown = (e) => { const k = e.key, f = k === "ArrowRight" || k === "PageDown" || k === " ", b = k === "ArrowLeft" || k === "PageUp"; if (f || b) { e.preventDefault(); turn(f ? 1 : -1); } };
let sx = 0; $("r-book").onpointerdown = (e) => (sx = e.clientX); $("r-book").onpointerup = (e) => { const dx = e.clientX - sx; if (Math.abs(dx) > 50) turn(dx < 0 ? 1 : -1); };
$("r-book").onwheel = (e) => { if (Math.abs(e.deltaY) > 20) { e.preventDefault(); turn(e.deltaY > 0 ? 1 : -1); } };
rFlow().addEventListener("load", () => paginate(true), true); window.addEventListener("resize", () => $("d-read").open && paginate(true));
