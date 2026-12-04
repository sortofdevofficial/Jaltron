import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import { getFirestore, doc, setDoc, getDoc, getDocs, updateDoc, deleteDoc, addDoc, collection, query, where, orderBy, limit, onSnapshot, arrayUnion, arrayRemove, deleteField } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";
import { AGENTS, COLORS, md, esc } from "./agents.js";

const app = initializeApp({
  apiKey: "AIzaSyDlqQYIPue53vx1tpm7-DYYKMZB4OatiDg",
  authDomain: "jaltron0.firebaseapp.com",
  projectId: "jaltron0",
  storageBucket: "jaltron0.firebasestorage.app",
  messagingSenderId: "934608488435",
  appId: "1:934608488435:web:6247557aea521bad96f486"
});
const auth = getAuth(app), db = getFirestore(app);

const $ = (id) => document.getElementById(id);
const now = () => Math.floor(Date.now() / 1000);
const fmt = (t) => (t ? new Date(t * 1000).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "");
const clean = (s) => s.trim().replace(/[^a-zA-Z0-9_]/g, "").toLowerCase();
let tt;
const toast = (m) => { const t = $("toast"); t.textContent = m; t.classList.add("show"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("show"), 2800); };

// ---------- state ----------
let me = null, prof = null, signUp = false;
let scope = "me", workspaces = [], notes = [], customAgents = [];
let agentId = "jaltron", chat = [], teamMsgs = [], unsubs = [], wsUnsub = null;
let editing = null, editCol = COLORS[0], editImg = "";

const allAgents = () => [...AGENTS, ...customAgents];
const agent = () => allAgents().find((a) => a.id === agentId) || AGENTS[0];
const base = () => (scope === "me" ? doc(db, "u", me.uid) : doc(db, "w", scope));
const curWs = () => workspaces.find((w) => w.id === scope);

// ---------- API ----------
async function api(payload) {
  const r = await fetch("/api/jaltron", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error || "Request failed");
  return d;
}
const ai = (prompt, system) => api({ prompt, system: system || agent().s, provider: prof?.p?.pv || "auto" });

function ask(title, ph = "") {
  return new Promise((res) => {
    $("k-title").textContent = title; $("k-in").value = ""; $("k-in").placeholder = ph;
    const d = $("d-ask");
    d.onclose = () => res(d.returnValue === "ok" ? $("k-in").value.trim() : "");
    d.showModal(); $("k-in").focus();
  });
}

// ---------- auth ----------
$("auth-seg").onclick = (e) => {
  const m = e.target.dataset.m; if (!m) return;
  signUp = m === "up";
  [...$("auth-seg").children].forEach((b) => b.classList.toggle("on", b.dataset.m === m));
  $("a-un").classList.toggle("hidden", !signUp);
  $("a-go").textContent = signUp ? "Create account" : "Sign in";
};
$("auth-form").onsubmit = async (e) => {
  e.preventDefault(); $("a-go").disabled = true;
  try {
    const em = $("a-em").value.trim(), pw = $("a-pw").value;
    if (signUp) {
      const c = await createUserWithEmailAndPassword(auth, em, pw);
      await ensureUser(c.user, clean($("a-un").value) || clean(em.split("@")[0]));
    } else await signInWithEmailAndPassword(auth, em, pw);
  } catch (err) { toast(err.message.replace("Firebase:", "").trim()); }
  $("a-go").disabled = false;
};
$("a-google").onclick = async () => {
  try {
    const c = await signInWithPopup(auth, new GoogleAuthProvider());
    await ensureUser(c.user, clean(c.user.displayName || c.user.email.split("@")[0]).slice(0, 18));
  } catch (err) { toast(err.message.replace("Firebase:", "").trim()); }
};
$("logout").onclick = () => signOut(auth);

async function ensureUser(user, un) {
  const ref = doc(db, "u", user.uid), s = await getDoc(ref);
  if (!s.exists()) {
    prof = { uid: user.uid, un: un || "user" + user.uid.slice(0, 5), em: user.email || "", ts: now(), la: now(), p: { th: "dark", ac: COLORS[0], pv: "auto" } };
    await setDoc(ref, prof);
  } else { prof = s.data(); prof.p = prof.p || { th: "dark", ac: COLORS[0], pv: "auto" }; updateDoc(ref, { la: now() }); }
  paint();
}

onAuthStateChanged(auth, async (u) => {
  me = u;
  $("auth").classList.toggle("hidden", !!u);
  $("app").classList.toggle("hidden", !u);
  if (!u) { unsubs.forEach((f) => f()); wsUnsub?.(); return; }
  await ensureUser(u);
  const ag = await getDocs(collection(db, "u", u.uid, "a"));
  customAgents = ag.docs.map((d) => ({ id: d.id, custom: true, ...d.data() }));
  wsUnsub?.();
  wsUnsub = onSnapshot(query(collection(db, "w"), where("m", "array-contains", u.uid)), (s) => {
    workspaces = s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.ts - b.ts);
    if (scope !== "me" && !curWs()) scope = "me";
    renderWsSel(); renderHeader();
  });
  renderAgents(); renderChips(); setScope("me");
});

// ---------- appearance / settings ----------
function paint() {
  const p = prof.p;
  document.documentElement.dataset.theme = p.th;
  document.documentElement.style.setProperty("--accent", p.ac);
  $("me-un").textContent = prof.un; $("me-av").textContent = prof.un[0]?.toUpperCase() || "?";
  $("st-un").value = prof.un; $("st-pv").value = p.pv || "auto";
  [...$("st-theme").children].forEach((b) => b.classList.toggle("on", b.dataset.v === p.th));
  $("st-ac").innerHTML = COLORS.map((c) => `<span class="sw ${c === p.ac ? "on" : ""}" style="background:${c}" data-c="${c}"></span>`).join("");
}
const savePref = (k, v) => { prof.p[k] = v; paint(); updateDoc(doc(db, "u", me.uid), { ["p." + k]: v }); };
$("st-theme").onclick = (e) => e.target.dataset.v && savePref("th", e.target.dataset.v);
$("st-ac").onclick = (e) => e.target.dataset.c && savePref("ac", e.target.dataset.c);
$("st-pv").onchange = (e) => savePref("pv", e.target.value);
$("st-un-go").onclick = async () => {
  const un = clean($("st-un").value);
  if (un.length < 3) return toast("At least 3 characters.");
  await updateDoc(doc(db, "u", me.uid), { un }); prof.un = un; paint(); toast("Username updated");
};

// ---------- navigation ----------
function go(p) {
  document.querySelectorAll("#nav button").forEach((b) => b.classList.toggle("on", b.dataset.p === p));
  document.querySelectorAll(".panel").forEach((x) => x.classList.toggle("on", x.id === "p-" + p));
  if (p === "saved") loadSaved();
}
$("nav").onclick = (e) => e.target.dataset.p && go(e.target.dataset.p);

// ---------- workspaces ----------
function renderWsSel() {
  $("ws-sel").innerHTML = `<option value="me">👤 Personal</option>` + workspaces.map((w) => `<option value="${w.id}">👥 ${esc(w.n)}</option>`).join("");
  $("ws-sel").value = scope;
}
function renderHeader() {
  const w = curWs();
  $("ws-title").textContent = w ? w.n : "My Notes";
  $("ws-people").classList.toggle("hidden", !w);
  document.querySelectorAll(".ws-only").forEach((b) => b.classList.toggle("hidden", !w));
  $("t-sub").textContent = w ? `${w.m.length} member${w.m.length === 1 ? "" : "s"}` : "";
}
$("ws-sel").onchange = (e) => setScope(e.target.value);
$("ws-new").onclick = async () => {
  const n = await ask("Name your workspace", "e.g. Study group, Startup HQ");
  if (!n) return;
  const r = await addDoc(collection(db, "w"), { n: n.slice(0, 40), o: me.uid, m: [me.uid], mu: { [me.uid]: prof.un }, ts: now() });
  toast("Workspace created"); setScope(r.id);
};

function setScope(id) {
  unsubs.forEach((f) => f()); unsubs = [];
  scope = id; notes = []; teamMsgs = [];
  chat = [{ r: "ai", m: "Hi! Pick an agent above and ask me anything.", ts: now(), a: "Jaltron" }];
  renderWsSel(); renderHeader(); renderNotes(); renderChat();
  unsubs.push(onSnapshot(query(collection(base(), "n"), orderBy("ts", "desc"), limit(200)), (s) => { notes = s.docs.map((d) => ({ id: d.id, ...d.data() })); renderNotes(); }, (e) => toast(e.message)));
  if (id !== "me") unsubs.push(onSnapshot(query(collection(base(), "c"), orderBy("ts", "asc"), limit(150)), (s) => { teamMsgs = s.docs.map((d) => d.data()); renderTeam(); }));
  const on = document.querySelector("#nav .on")?.dataset.p;
  if (id === "me" && on === "team") go("notes");
}

// members
function openMembers() {
  const w = curWs(); if (!w) return;
  const owner = w.o === me.uid;
  $("m-title").textContent = w.n;
  $("m-list").innerHTML = w.m.map((u) => `<div class="mem"><span class="av">${esc((w.mu[u] || "?")[0].toUpperCase())}</span><b>${esc(w.mu[u] || "member")}${u === w.o ? " · owner" : ""}</b>${owner && u !== w.o ? `<button class="btn sm danger" data-rm="${u}">Remove</button>` : ""}</div>`).join("");
  $("m-leave").textContent = owner ? "Delete workspace" : "Leave";
  $("d-mem").showModal();
}
$("ws-people").onclick = openMembers;
$("m-close").onclick = () => $("d-mem").close();
$("m-list").onclick = async (e) => {
  const u = e.target.dataset.rm; if (!u) return;
  await updateDoc(base(), { m: arrayRemove(u), ["mu." + u]: deleteField() }); setTimeout(openMembers, 400);
};
$("m-inv").onclick = async () => {
  const un = clean($("m-un").value); if (!un) return;
  const s = await getDocs(query(collection(db, "u"), where("un", "==", un), limit(1)));
  if (s.empty) return toast("No user with that username.");
  const u = s.docs[0].data();
  await updateDoc(base(), { m: arrayUnion(u.uid), ["mu." + u.uid]: u.un });
  $("m-un").value = ""; toast(`${u.un} added`); setTimeout(openMembers, 400);
};
$("m-leave").onclick = async () => {
  const w = curWs(), id = w.id;
  if (w.o === me.uid) { if (!confirm("Delete this workspace for everyone?")) return; await deleteDoc(doc(db, "w", id)); }
  else await updateDoc(doc(db, "w", id), { m: arrayRemove(me.uid), ["mu." + me.uid]: deleteField() });
  $("d-mem").close(); setScope("me");
};

// ---------- notes ----------
function renderNotes() {
  const q = $("n-search").value.toLowerCase(), f = $("n-filter").value;
  const list = notes.filter((n) => (f === "all" || (f === "pin" ? n.pin : n.tag === f)) && (n.t + n.b + (n.tg || []).join(" ")).toLowerCase().includes(q))
    .sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || b.ts - a.ts);
  $("notes").innerHTML = list.length ? list.map((n) => `
    <div class="note" data-id="${n.id}" style="--c:${n.col || COLORS[0]}">
      ${n.img ? `<img src="${esc(n.img)}" alt="" />` : ""}
      <h4>${n.pin ? "📌 " : ""}${esc(n.ic || "")} ${esc(n.t)}</h4>
      <div class="b">${esc(n.b)}</div>
      <div class="f">${n.tag === "ai" ? '<span class="tag">✨ AI</span>' : ""}${(n.tg || []).map((t) => `<span class="tag">#${esc(t)}</span>`).join("")}<span style="margin-left:auto">${n.by ? esc(n.by) + " · " : ""}${fmt(n.ed || n.ts)}</span></div>
    </div>`).join("") : `<p class="muted">Nothing here yet — create your first note.</p>`;
}
$("n-search").oninput = $("n-filter").onchange = renderNotes;
$("notes").onclick = (e) => { const c = e.target.closest(".note"); if (c) openEditor(c.dataset.id); };
$("n-new").onclick = () => openEditor(null);
$("n-ai").onclick = async () => {
  const t = await ask("What should the AI write notes about?", "e.g. Photosynthesis, launch plan for my app");
  if (!t) return; toast("Writing…");
  try {
    const r = await ai(`Write clear, well-structured notes about: ${t}`);
    await addDoc(collection(base(), "n"), { t: t.slice(0, 80), b: r.reply.slice(0, 8000), tag: "ai", col: COLORS[3], ic: agent().ic, ts: now(), by: agent().n });
  } catch (e) { toast(e.message); }
};

$("e-col").onclick = (e) => { if (e.target.dataset.c) { editCol = e.target.dataset.c; paintCols(); } };
const paintCols = () => ($("e-col").innerHTML = COLORS.map((c) => `<span class="sw ${c === editCol ? "on" : ""}" style="background:${c}" data-c="${c}"></span>`).join(""));
function openEditor(id) {
  editing = id ? notes.find((n) => n.id === id) : null;
  const n = editing || {};
  $("e-ic").value = n.ic || ""; $("e-t").value = n.t || ""; $("e-b").value = n.b || "";
  $("e-tg").value = (n.tg || []).join(", "); $("e-pin").checked = !!n.pin; $("e-img").value = "";
  editCol = n.col || COLORS[0]; editImg = n.img || ""; paintCols();
  $("e-img-rm").classList.toggle("hidden", !editImg); $("e-del").classList.toggle("hidden", !editing);
  $("d-note").showModal();
}
$("e-img-rm").onclick = () => { editImg = ""; $("e-img-rm").classList.add("hidden"); };
$("e-cancel").onclick = () => $("d-note").close();
document.querySelectorAll("[data-ai]").forEach((b) => (b.onclick = async () => {
  const body = $("e-b").value.trim(); if (!body) return toast("Write something first.");
  b.disabled = true;
  try { const r = await ai(`${b.dataset.ai}\n\nNOTE:\n${body}`, agent().s + " Return only the resulting note text."); $("e-b").value = r.reply; }
  catch (e) { toast(e.message); }
  b.disabled = false;
}));
$("e-save").onclick = async () => {
  const b = $("e-b").value.trim(), t = $("e-t").value.trim() || "Untitled";
  if (!b && !t) return;
  $("e-save").disabled = true;
  try {
    const f = $("e-img").files[0];
    if (f) {
      const b64 = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(",")[1]); r.onerror = no; r.readAsDataURL(f); });
      editImg = (await api({ action: "upload_image", imageBase64: b64 })).url || "";
    }
    const data = { t: t.slice(0, 80), b: b.slice(0, 8000), col: editCol, ic: $("e-ic").value.trim(), pin: $("e-pin").checked, img: editImg, tg: $("e-tg").value.split(",").map((x) => x.trim().replace(/^#/, "")).filter(Boolean).slice(0, 6) };
    if (editing) await updateDoc(doc(base(), "n", editing.id), { ...data, ed: now() });
    else await addDoc(collection(base(), "n"), { ...data, tag: "self", ts: now(), by: prof.un });
    $("d-note").close(); toast("Saved");
  } catch (e) { toast(e.message); }
  $("e-save").disabled = false;
};
$("e-del").onclick = async () => { if (!confirm("Delete this note?")) return; await deleteDoc(doc(base(), "n", editing.id)); $("d-note").close(); };

// ---------- AI chat ----------
function renderChips() { $("chips").innerHTML = allAgents().map((a) => `<button class="chip ${a.id === agentId ? "on" : ""}" data-a="${a.id}">${esc(a.ic)} ${esc(a.n)}</button>`).join(""); }
$("chips").onclick = (e) => { if (e.target.dataset.a) { agentId = e.target.dataset.a; renderChips(); toast(agent().n + " is ready"); } };
function renderChat() {
  const box = $("c-box");
  box.innerHTML = chat.map((x, i) => x.r === "user"
    ? `<div class="m me"><div class="bubble">${esc(x.m)}</div></div>`
    : `<div class="m"><div class="bubble ${x.typing ? "typing" : ""}">${x.typing ? "Thinking…" : md(x.m)}</div><small>${esc(x.a || "")} · ${fmt(x.ts)} ${i > 0 && !x.typing ? `<a href="#" data-sn="${i}">+ save as note</a>` : ""}</small></div>`).join("");
  box.scrollTop = box.scrollHeight;
}
$("c-box").onclick = async (e) => {
  const i = e.target.dataset.sn; if (i === undefined) return; e.preventDefault();
  const m = chat[i];
  await addDoc(collection(base(), "n"), { t: m.m.split("\n")[0].replace(/[#*]/g, "").slice(0, 60) || "AI note", b: m.m.slice(0, 8000), tag: "ai", col: COLORS[3], ic: agent().ic, ts: now(), by: m.a || "AI" });
  toast("Saved to notes");
};
async function sendChat() {
  const text = $("c-in").value.trim(); if (!text || $("c-send").disabled) return;
  $("c-in").value = ""; chat.push({ r: "user", m: text, ts: now() });
  const typing = { r: "ai", typing: 1, ts: now() }; chat.push(typing); renderChat();
  $("c-send").disabled = true;
  try {
    const hist = chat.filter((x) => !x.typing).slice(-9, -1).map((x) => (x.r === "user" ? "User: " : "Assistant: ") + x.m.slice(0, 800)).join("\n");
    const ctx = $("c-ctx").checked ? "\n\nUSER NOTES (for context):\n" + notes.slice(0, 15).map((n) => `- ${n.t}: ${n.b.slice(0, 250)}`).join("\n") : "";
    const r = await ai(`${hist ? "Conversation so far:\n" + hist + "\n\n" : ""}${ctx}\n\nUser: ${text}`);
    chat.splice(chat.indexOf(typing), 1, { r: "ai", m: r.reply, ts: now(), a: agent().n });
  } catch (e) { chat.splice(chat.indexOf(typing), 1, { r: "ai", m: "Error: " + e.message, ts: now(), a: "System" }); }
  $("c-send").disabled = false; renderChat();
}
$("c-send").onclick = sendChat;
$("c-in").onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendChat(); } };
$("c-clear").onclick = () => setScope(scope);
$("c-save").onclick = async () => {
  if (chat.length < 3) return toast("Chat first, then save.");
  const first = chat.find((x) => x.r === "user")?.m || "Chat";
  await addDoc(collection(db, "u", me.uid, "c"), { t: first.slice(0, 45), m: chat.slice(-14).map((x) => ({ r: x.r, m: (x.m || "").slice(0, 1500), ts: x.ts, a: x.a || "" })), ts: now() });
  toast("Chat saved");
};
async function loadSaved() {
  const s = await getDocs(query(collection(db, "u", me.uid, "c"), orderBy("ts", "desc"), limit(30)));
  $("saved").innerHTML = s.empty ? `<p class="muted">No saved chats yet.</p>` : s.docs.map((d) => { const c = d.data(); return `<div class="card"><h4>${esc(c.t)}</h4><p class="muted" style="margin:.4rem 0 .8rem">${fmt(c.ts)} · ${c.m.length} messages</p><div class="row"><button class="btn sm primary" data-lo="${d.id}">Open</button><button class="btn sm danger" data-de="${d.id}">Delete</button></div></div>`; }).join("");
}
$("saved").onclick = async (e) => {
  const lo = e.target.dataset.lo, de = e.target.dataset.de;
  if (lo) { chat = (await getDoc(doc(db, "u", me.uid, "c", lo))).data().m; renderChat(); go("chat"); }
  if (de) { await deleteDoc(doc(db, "u", me.uid, "c", de)); loadSaved(); }
};

// ---------- team chat ----------
function renderTeam() {
  const box = $("t-box");
  box.innerHTML = teamMsgs.map((x) => x.uid === me.uid && !x.ai
    ? `<div class="m me"><div class="bubble">${esc(x.m)}</div><small>${fmt(x.ts)}</small></div>`
    : `<div class="m"><div class="bubble">${x.ai ? md(x.m) : esc(x.m)}</div><small>${x.ai ? "✨ " : ""}${esc(x.u)} · ${fmt(x.ts)}</small></div>`).join("") || `<p class="muted">No messages yet. Say hi 👋</p>`;
  box.scrollTop = box.scrollHeight;
}
async function sendTeam(forceAi) {
  let text = $("t-in").value.trim(); if (!text) return;
  const wantsAi = forceAi || /^@ai\b/i.test(text);
  text = text.replace(/^@ai\b\s*/i, "") || text; $("t-in").value = "";
  await addDoc(collection(base(), "c"), { m: text, u: prof.un, uid: me.uid, ts: now() });
  if (!wantsAi) return;
  try {
    const hist = teamMsgs.slice(-10).map((x) => `${x.u}: ${x.m.slice(0, 500)}`).join("\n");
    const r = await ai(`Team chat so far:\n${hist}\n\nRespond helpfully to the latest message from ${prof.un}: ${text}`, agent().s + " You are replying inside a team chat; be concise.");
    await addDoc(collection(base(), "c"), { m: r.reply.slice(0, 4000), u: agent().n, uid: "ai", ai: 1, ts: now() });
  } catch (e) { toast(e.message); }
}
$("t-send").onclick = () => sendTeam(false);
$("t-ai").onclick = () => sendTeam(true);
$("t-in").onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendTeam(false); } };

// ---------- agents ----------
function renderAgents() {
  $("ag-grid").innerHTML = allAgents().map((a) => `<div class="card"><div style="font-size:1.8rem">${esc(a.ic)}</div><h4 style="margin:.3rem 0">${esc(a.n)}</h4><p class="muted" style="min-height:2.4em">${esc(a.d || (a.s || "").slice(0, 90))}</p><div class="row" style="margin-top:.8rem"><button class="btn sm primary" data-use="${a.id}">Chat</button>${a.custom ? `<button class="btn sm danger" data-del="${a.id}">Delete</button>` : ""}</div></div>`).join("");
}
$("ag-grid").onclick = async (e) => {
  const u = e.target.dataset.use, d = e.target.dataset.del;
  if (u) { agentId = u; renderChips(); go("chat"); }
  if (d) { await deleteDoc(doc(db, "u", me.uid, "a", d)); customAgents = customAgents.filter((a) => a.id !== d); if (agentId === d) agentId = "jaltron"; renderAgents(); renderChips(); }
};
$("ag-new").onclick = () => { $("g-ic").value = $("g-n").value = $("g-s").value = ""; $("d-ag").showModal(); };
$("g-cancel").onclick = () => $("d-ag").close();
$("g-save").onclick = async () => {
  const n = $("g-n").value.trim(), s = $("g-s").value.trim();
  if (!n || !s) return toast("Name and instructions are required.");
  const a = { n: n.slice(0, 30), ic: $("g-ic").value.trim() || "🤖", s: s.slice(0, 2000), d: s.slice(0, 80) };
  const r = await addDoc(collection(db, "u", me.uid, "a"), a);
  customAgents.push({ id: r.id, custom: true, ...a }); renderAgents(); renderChips(); $("d-ag").close(); toast("Agent created");
};

// ---------- summarizer ----------
const MODES = { b: "Summarize this into clear bullet points and list key terms.", f: "Turn this into 5 exam flashcards (Q & A).", a: "Turn this into a structured action plan with priorities and next steps.", e: "Explain this simply, as if to a 12-year-old." };
let lastSum = "";
$("s-go").onclick = async () => {
  const t = $("s-in").value.trim(); if (t.length < 20) return toast("Paste a bit more text.");
  $("s-go").disabled = true;
  try {
    lastSum = (await ai(`${MODES[$("s-mode").value]}\n\nTEXT:\n${t.slice(0, 12000)}`, "You are a precise summarizer. Be concise and easy to scan.")).reply;
    $("s-out").innerHTML = md(lastSum); $("s-out").classList.remove("hidden"); $("s-save").classList.remove("hidden");
  } catch (e) { toast(e.message); }
  $("s-go").disabled = false;
};
$("s-save").onclick = async () => {
  await addDoc(collection(base(), "n"), { t: "Summary: " + $("s-in").value.trim().slice(0, 40), b: lastSum, tag: "ai", col: COLORS[1], ic: "📄", ts: now(), by: "Summarizer" });
  toast("Saved to notes");
};
