# Jaltron

**Jaltron is an AI workspace for notes, plans and teamwork.** Users sign in with Google, then write notes, run a Kanban board, chat with an AI, generate flashcards, run background AI tasks, and share workspaces with other people. It is a static web app (plain HTML/CSS/JS, no framework) plus one serverless API function, hosted on **Vercel**, with data in **Firebase**.

> This file is written for humans **and** AI assistants. If you are an AI editing this project, read sections 4, 5 and 11 first.

---

## 1. Quick facts

| Thing | Value |
|---|---|
| Frontend | `index.html` + `style.css` + `app.js` (ES modules, no framework, no build required to run) |
| Backend | One Vercel serverless function, `api/jaltron.js` (AI + image upload). Everything else talks to the database directly from the browser, protected by `firestore.rules` |
| Auth | Firebase Authentication, **Google sign-in only**. The API checks the user's login token against Google's public keys (no secret keys needed) |
| Database | Firebase Firestore (rules in `firestore.rules`) |
| File attachments | Appwrite Storage (REST, no SDK) |
| Profile / cover images | ImgBB (uploaded through the API function, key stays server-side) |
| AI models | Groq (`openai/gpt-oss-20b`) with automatic failover to Gemini (`gemini-3.5-flash-lite`) |
| Subscriptions | Manual: users place an order in the app, contact you on Discord / pratr.vercel.app, and an admin approves it (30 days) |
| Admin | `/admin.html` — works directly on the database; admin accounts are listed in `firestore.rules` (`isAdmin`) and `admin.js` (`ADMINS`) |
| Hosting | Vercel, deployed from GitHub |
| Browser storage | **None.** No localStorage/sessionStorage anywhere. Everything lives in the account. |

## 2. Features (what users see)

- **Home** – greeting, stats, quick actions, focus timer (25/50/5 min), cards due soon, recent notes.
- **Notes studio** – a three-pane notes app: a **library** (All, Pinned, Recent, AI notes, Flashcard decks, With files, Unfiled, Trash) plus **albums** (a cover + collage, drag notes onto them) and **#tags**; a note **list** (list / cards / photo-album gallery view, search, sort); and an **inline editor** that autosaves (title, emoji, album, tags, cover, attachments, Markdown toolbar, preview, book reader, export to PDF/DOCX/HTML/TXT/MD, duplicate, Trash). **Ask AI** docks Jaltron next to the note: quick actions (summarize, improve, grammar, continue, checklist, ideas, titles, flashcards, tasks) and free chat that can edit the note (with undo). Note conversations are saved as chats (`nt` = note id). On narrow screens the three panes become a drill-down (Library → List → Editor).
- **Board** – Kanban (To do / In progress / Done) with drag-and-drop, priority, due date, assignee (in workspaces), and **AI plan** (goal → cards) / **AI subtasks**.
- **AI Chats** – attach images, PDFs and text files (paperclip, or paste an image): the AI can describe photos, read text in images and summarize PDFs; files are saved with the chat. The AI can also act in the app: ask it to add a task/card (with dates like “tomorrow”), create a note, mark a task done, start the focus timer or make flashcards. Many chats, auto-saved, rename/delete, voice input, "use my notes as context", copy / regenerate / save reply as a note.
- **Tools** – a tool hub: grammar & spelling, paraphraser, tone changer, shorten/expand, summarizer, translator, explain simply, email writer, titles & hashtags, code helper, text → Board tasks, image/PDF → text (OCR); file converters (PNG/JPG/WEBP + resize, images → PDF, DOCX → text, text → DOCX/PDF/HTML/TXT/MD, CSV ⇄ JSON, Markdown → HTML) that run in the browser; and utilities (word counter, case converter, line tools, JSON formatter, Base64, URL encode, generators).
- **Flashcards** – generate from a topic, pasted text, or a note. Options: 5/10/15/20 cards, difficulty, style (Q&A, term & definition, quiz), hints. Flip-card study mode with progress, got-it/review tracking, shuffle, and a summary. Decks can be saved (stored as notes).
- **Tasks (background)** – hand the AI a job (Plan / Research / Write / Custom) and keep working; result lands in the list, optionally as a note. A corner pill shows running jobs.
- **Workspaces + Team Chat** – create workspaces (left rail), invite people by username, shared notes/board/tasks, team chat with `@ai`.
- **Plans** – Freemium / Lite / Plus / Pro with limits (section 7). The Plans page tells users to talk to us on Discord or PRATR.VERCEL.APP to buy; they can place an order (they get an order ID) and see its status there.
- **Admin page** (`/admin.html`) – overview (users, paid orders, revenue, active subscribers), order list with search by order id / payment id / username, approve (activate) or cancel pending orders, revoke paid ones, and set any user's plan.
- **Search (Ctrl/Cmd+K)**, **Help** page, **Settings** (profile photo, username).
- Fully responsive: sidebar layout on desktop, bottom tab bar on phones.

## 3. Repository layout

**Deployed (repo root):**

```
/
├─ index.html  style.css  app.js  plans.js  favicon.png     the app
├─ admin.html  admin.js                                      admin page (/admin.html)
├─ api/
│  ├─ _lib.js        login-token check + AI providers
│  └─ jaltron.js     POST /api/jaltron   AI + image upload
├─ firestore.rules   security rules (paste into the Firebase console)
├─ package.json      type: module + firebase-admin dependency
├─ .gitignore
└─ README.md
```

**Readable sources** (keep in `src/` in the repo and build from them): `index.html`, `admin.html`, `style.css`, `app.js`, `lib.js`, `admin.js`, `plans.js`. The `api/jaltron.js` and `api/_lib.js` are shipped readable. `lib.js` (icons, markdown, PDF export, text cleanup) is merged into the built `app.js`.

## 4. How it works

```
Browser ──(Google sign-in)──► Firebase Auth
   │
   ├──(realtime read/write)──► Firestore      notes, boards, chats, workspaces, plans, orders…
   ├──(upload/delete files)──► Appwrite       attachments
   └──(POST + login token)───► /api/jaltron ──► Groq → Groq #2 → Gemini (AI)  ·  ImgBB (images)
```

- `app.js` is one module organised by `// ---------- section ----------` comments (auth, settings, navigation/home, workspaces, notes, attachments, AI chats, team chat, tasks, flashcards, board, focus timer, command palette, voice/preview, profile photo, plans, pickers, reader).
- UI is plain DOM: `const $ = (id) => document.getElementById(id)`. Panels are `<section class="panel" id="p-NAME">`, nav buttons use `data-p="NAME"`, and `go(NAME)` switches them.
- **Scope**: `scope === "me"` is the personal space (`u/{uid}`); otherwise a workspace id (`w/{id}`). `base()` returns the active document; notes, tasks, cards and team chat are its sub-collections. Listeners are rebuilt in `setScope()`.
- **Security lives in `firestore.rules`**: only admins can write a plan (`s/{uid}`); users can only create a pending order for themselves at the exact plan price; the daily AI counter and attachment counters can't exceed the plan's limits. The daily AI limit and the workspace limit are counted by the app.
- **AI calls** use `ai(prompt, system, max)` → `/api/jaltron`, then `tidy()` cleans the text.
- **Compact saving**: `pack(obj, isUpdate)` drops empty values; on updates it becomes `deleteField()`.
- **Never show internals to users**: no mention of the database, IDs or how data is stored.

### API (`POST /api/jaltron`, JSON, header `Authorization: Bearer <Firebase ID token>`)

| Body | Response |
|---|---|
| `{ prompt, system?, max?, files? }` (`max` 300–4000, default 1500; `files` = up to 3 × `{ id, t }` Appwrite file ids) | `{ reply, engine }` – with `files` the request goes to Gemini only (it can see images/PDFs; needs `GEMINI_KEY`) |
| `{ action: "upload_image", imageBase64 }` | `{ url, thumb }` |

Failover: Groq `GROQ_KEY` → Groq `GROQ_KEY2` → Gemini `GEMINI_KEY`. Errors: `400` bad input, `401` not signed in, `502` AI failed.

## 5. Data model (Firestore)

Field names are deliberately short. Empty values are not stored.

```
u/{uid}                      user
   un    username (3–24, a-z 0-9 _, unique-checked by the app)
   ts    created (unix seconds)        ph   photo URL, or "0" = skipped/none
   fu    attachment count    fb  attachment bytes   aid  IST date of last AI use   ain  AI requests that day
 u/{uid}/n   notes     u/{uid}/t  tasks     u/{uid}/k  board cards     u/{uid}/c  AI chats     u/{uid}/a  albums
s/{uid}                      subscription (only admins can write)
   plan  "lite" | "plus" | "pro"   exp  valid until (unix s)
o/{orderId}                  order (users create their own pending order; admins approve/cancel)
   u uid · un username · p plan · a amount (paise) · s c(pending) / p(aid) / x(cancelled)
   ts created · pid payment reference · pa paid at · exp plan valid until · m 1 if added manually · by admin uid

w/{workspaceId}              workspace
   n name   o owner uid   m [member uids]   mu {uid: username}   ts created
 w/{id}/n notes   w/{id}/t tasks   w/{id}/k cards   w/{id}/c team chat
```

| Doc | Fields |
|---|---|
| **Album** | `n` name · `e` emoji · `cv` cover url · `ts` (collection `a`, personal or workspace) |
| **Note** | `al` album id · `dl` moved to Trash at (unix s) · `t` title · `b` body (Markdown, ≤8000) · `ic` emoji · `pin` · `img` cover URL · `fl` attachments `[{i: Appwrite file id, n name, s bytes, t mime, u uploader uid}]` · `tg` tags · `tag:"ai"` if AI-made · `fc` flashcards `[{q,a,h?}]` · `ts` created · `ed` edited · `by` author (workspaces only) · `col` legacy colour |
| **Task** | `p` prompt · `k` type · `s` status `r`unning/`d`one/`e`rror · `o` output or error · `ts` · `dn` finished · `by` |
| **Card** | `t` title · `d` details · `s` 0 todo/1 doing/2 done · `p` priority 0–2 · `du` due `YYYY-MM-DD` · `as` assignee username · `ts` · `by` |
| **Chat** | `t` title · `m` `[{r:"u"\|"a", m, fl?}]` (last 60; `fl` = attachments `[{i,n,s,t}]`) · `ts` created · `up` updated |
| **Team message** | `m` text · `u` sender name · `uid` sender uid (`"ai"` for AI) · `ai:1` · `ts` |

## 6. Third-party accounts you need

1. **Firebase** – create a project → Authentication → enable **Google** → Authorized domains: add your Vercel domain(s) and custom domain. Create Firestore (production mode) → paste `firestore.rules` → Publish. Copy the web-app config into `initializeApp({...})` in `app.js` and `admin.js` (client keys are public by design).
2. **Appwrite** – create a project and a Storage bucket. Put the endpoint, project id and bucket id in `AW` in `plans.js`. Add a **Web platform** with your Vercel hostname (CORS). Bucket: allow `create` for role *Any*, max file size ≥ 5 MB, extensions `pdf, png, jpg, jpeg, webp, txt, docx`.
3. **ImgBB** – API key for profile photos and note cover images.
4. **Groq** – one or two API keys; **Google AI Studio** – a Gemini key (final fallback). At least one is required.

## 7. Plans, payments and the admin page

| Plan | Price | Attachments | Per file | Storage | AI / day | Workspaces owned |
|---|---|---|---|---|---|---|
| Freemium | free | 5 | 2 MB | 10 MB | 30 | 1 |
| Jaltron Lite | ₹19/mo | 25 | 3 MB | 75 MB | 150 | 3 |
| Jaltron Plus | ₹49/mo | 100 | 4 MB | 250 MB | 400 | 10 |
| Jaltron Pro | ₹99/mo | 300 | 5 MB | 600 MB | 1500 | 50 |

Edit limits and prices in `PLANS` (`plans.js`). The limits and prices are also written into `firestore.rules` (`maxFiles`, `maxMb`, `maxAi`, `orderOk`) — keep both in sync. Free-plan PDF exports carry a "Made with Jaltron" footer.

**Buying a plan** – the Plans page shows a big notice: *talk in the Discord server or on PRATR.VERCEL.APP to buy*. Then:
1. On **Plans**, the user presses **Order this plan** → a pending order `o/JAL-…` is created and listed with its **order ID** (max 3 pending).
2. The user sends you that order ID (Discord or the website) together with the payment.
3. In the admin page search the order ID and press **Approve…** → the plan activates for **30 days** (`s/{uid}`); the same plan again extends the expiry. When time runs out the user is back on Freemium.

**Admin page** – open `https://YOUR-DOMAIN/admin.html`, sign in with Google. If the account isn't an admin, the page shows its account ID — add it to `ADMINS` in `admin.js` **and** to `isAdmin()` in `firestore.rules`, publish the rules and redeploy.
- *Overview*: users, paid orders, revenue, active subscribers per plan.
- *Orders*: search by order id, payment reference, username or uid; filter Pending / Paid / Cancelled. **Approve…** activates the plan (optionally record a payment reference such as a UPI ref); **Cancel** rejects a pending order; **Revoke** cancels a paid order and returns the user to Freemium.
- *Users*: search by username or uid; **Set plan** grants any plan for N days (creates a `MAN-…` order for the record).

## 8. Deploy: GitHub → Vercel (step by step)

1. **Prepare the repo** (layout in section 3). `.gitignore`:
   ```
   node_modules
   .vercel
   .env*
   dist
   ```
2. **Push to GitHub**
   ```bash
   git init && git add . && git commit -m "Jaltron"
   git branch -M main
   git remote add origin https://github.com/YOU/jaltron.git
   git push -u origin main
   ```
3. **Import into Vercel** → *Add New → Project → Import Git Repository*. Framework preset **Other**, no build command, output directory = root. Vercel installs `firebase-admin` from `package.json` automatically.
4. **Environment variables** (Project → Settings → Environment Variables, then **Redeploy**):

   | Name | Purpose |
   |---|---|
   | `GROQ_KEY`, `GROQ_KEY2` (optional) | AI |
   | `GEMINI_KEY` (optional) | AI fallback |
   | `IMGBB_KEY` | image uploads |

   Never commit these.
5. **Allow the domain** in Firebase *Authorized domains* and in the Appwrite Web platform.
6. **Smoke test**: sign in → pick a username → create a note → send an AI message → attach a small PDF → create a workspace → open `/admin.html` → place an order on Plans and approve it in the admin page. Every push to `main` redeploys.

## 9. Local development and building

```bash
npm i -g vercel && npm i
vercel dev            # serves the static files and /api/* on http://localhost:3000
```
Add `localhost` to Firebase Authorized domains and put the env vars in a git-ignored `.env` (or `vercel env pull`).

**Production build** — run `sh build.sh` (it runs the commands below), or by hand (readable sources in `src/` → repo root):

```bash
npm i -D esbuild html-minifier-terser
npx esbuild src/app.js   --bundle --minify --charset=utf8 --format=esm --external:https://* --external:./plans.js --legal-comments=none --outfile=app.js
npx esbuild src/admin.js --bundle --minify --charset=utf8 --format=esm --external:https://* --external:./plans.js --legal-comments=none --outfile=admin.js
npx esbuild src/style.css --minify --charset=utf8 --outfile=style.css
for f in index admin; do npx html-minifier-terser --collapse-whitespace --conservative-collapse --remove-comments --minify-css true -o $f.html src/$f.html; done
cp src/plans.js plans.js
```
`plans.js` is deliberately not bundled so prices and limits stay editable.

## 10. Keyboard shortcuts

`Ctrl/Cmd + K` search & jump · `Enter` send message · `Shift + Enter` new line · `Esc` close a dialog · Flashcards: `←` `→` move, `Space` flip.

## 11. Guide for AI assistants and contributors

**Conventions**
- No frameworks. Plain ES modules; one DOM helper `$()`. Keep code short; prefer one-line handlers.
- **No localStorage/sessionStorage.** Persist through the user doc or collections.
- **Do not display Firestore/storage internals or IDs in the UI.** Error toasts should be human sentences.
- Google sign-in only; do not add email/password.
- One theme only (Sage). Do not add colour/theme pickers. Note colours are automatic (`colOf`).
- Store compactly: use `pack()`, short field names, omit empties. Don't rename existing fields (live data depends on them).
- Everything must work from 320 px phones to wide desktops. Test the ≤820 px layout (bottom nav) after any UI change.
- AI text must be plain: the system prompt (`SYS` in `lib.js`) forbids LaTeX/tables; `tidy()` repairs leftovers.

**How to add a panel**: add `<button data-p="x">` in `#nav`, a `<section class="panel" id="p-x">` in `<main>`, an icon in `lib.js` (`P` map), and (optionally) an entry in `cmdItems`. `go()` handles the rest.

**How to add stored data**: add a sub-collection under `base()`, subscribe in `setScope()` (and unsubscribe via `unsubs`), render in its own function, write with `pack()`, then **extend `firestore.rules`** (member read-write for `w/`, owner-only for `u/`). Without a rule the app shows permission errors.

**Tools**: every tool is an entry in the `TL` array in `app.js` (`k` id, `g` group, `n` name, `e` emoji, `d` description, `o` option selects, `f` file-input accept, `live` runs while typing, `noin` needs no input, `r(text, opts, files)` returns a string or `{ t, files: [{name, blob}] }`). AI tools wrap `ai()` via the `A()` helper. DOCX/ZIP/PDF are built by small helpers (`zipBlob`, `docxBlob`, `unzipOne`, `imgsPdf`) with no libraries. To add a tool, add an entry to `TL`.

**AI actions in chat**: the chat system prompt (`ACT` in `app.js`) tells the model to end its reply with lines like `[[ACTION {"do":"card","t":"…","du":"YYYY-MM-DD"}]]`. `doActions()` parses them, runs them (`card`, `note`, `done`, `timer`, `deck`), strips them from the visible text and appends ✅ confirmations. To add an action, document it in `ACT` and handle it in `doActions()`. Regenerate does not re-run actions.

**How to add an AI feature**: call `ai(prompt, system, max)` (counts toward the daily limit). For JSON output, ask for "ONLY a JSON array", parse defensively (see `parseCards`, which salvages truncated output), and raise `max` up to 4000.

**Pitfalls**: the user-doc rule only validates `un`; keep Appwrite ids (`fl[].i`) in notes so files can be deleted with the note; the plan lives in `s/` and only admins can write it (rules); users may only create pending orders in `o/`; counters `fu`/`fb`/`aid`/`ain` are written by the browser and capped by the rules.

## 12. Troubleshooting

| Symptom | Likely cause / fix |
|---|---|
| "No API keys found" | Add `GROQ_KEY` / `GEMINI_KEY` in Vercel and redeploy |
| "IMGBB_KEY is not configured" | Add `IMGBB_KEY` and redeploy |
| `/api/jaltron` 404 | File must be `api/jaltron.js` at the repo root; redeploy |
| API returns a syntax error about `export` | `package.json` needs `"type": "module"` |
| AI says "Session expired" | Sign out and in again; check `FIREBASE_PROJECT_ID` if you changed Firebase project |
| "This account isn't an admin" | Copy the account ID shown on `/admin.html` into `ADMINS` in `admin.js` and `isAdmin()` in `firestore.rules`; redeploy and publish the rules |
| Plan didn't change after paying | Admin → Orders → search the order ID → **Approve…** (the order must still be pending) |
| Google popup fails / "unauthorized domain" | Add the domain under Firebase → Authentication → Authorized domains |
| "Missing or insufficient permissions" | Publish `firestore.rules`; check the collection is covered |
| Attachment upload fails | Appwrite: add the Web platform hostname, bucket create permission, extension list, max size |
| "Daily AI limit reached" | Resets the next day; upgrade the plan |
| Invite says "No user with that username" | The person must sign in once and choose a username first |
| Changes don't show after deploy | Hard-refresh; the browser may cache `app.js` |

## 13. Ideas for later

Streaming AI replies · calendar view for cards · roles (viewer/editor) · activity feed · recurring tasks and reminders · file chat (ask questions about an attachment).
