# Jaltron

**Jaltron is an AI workspace for notes, plans and teamwork.** Users sign in with Google, then write notes, run a Kanban board, chat with an AI, generate flashcards, run background AI tasks, and share workspaces with other people. It is a static web app (plain HTML/CSS/JS, no framework) plus one serverless API function, hosted on **Vercel**, with data in **Firebase**.

> This file is written for humans **and** AI assistants. If you are an AI editing this project, read sections 4, 5 and 11 first.

---

## 1. Quick facts

| Thing | Value |
|---|---|
| Frontend | `index.html` + `style.css` + `app.js` (ES modules, no framework, no build required to run) |
| Backend | One Vercel serverless function: `api/jaltron.js` → `POST /api/jaltron` |
| Auth | Firebase Authentication, **Google sign-in only** |
| Database | Firebase Firestore (rules in `firestore.rules`) |
| File attachments | Appwrite Storage (REST, no SDK) |
| Profile / cover images | ImgBB (uploaded through the API function, key stays server-side) |
| AI models | Groq (`openai/gpt-oss-20b`) with automatic failover to Gemini (`gemini-3.5-flash-lite`) |
| Payments | Razorpay payment links (`PAY` in `plans.js`), plan switched manually for now |
| Hosting | Vercel, deployed from GitHub |
| Browser storage | **None.** No localStorage/sessionStorage anywhere. Everything lives in the account. |

## 2. Features (what users see)

- **Home** – greeting, stats, quick actions, focus timer (25/50/5 min), cards due soon, recent notes.
- **Notes** – masonry cards, search, filters (All/Pinned/Written/AI), pin, tags, emoji icon, symbol picker, cover image, file attachments (PDF, PNG, JPG, WEBP, TXT, DOCX), Markdown preview, AI buttons (Improve, Expand, Summarize, Fix grammar, To tasks), a paged **book-style reader**, and PDF export. Note colours are automatic.
- **Board** – Kanban (To do / In progress / Done) with drag-and-drop, priority, due date, assignee (in workspaces), and **AI plan** (goal → cards) / **AI subtasks**.
- **AI Chats** – many chats, auto-saved, rename/delete, voice input, "use my notes as context", copy / regenerate / save reply as a note.
- **Flashcards** – generate from a topic, pasted text, or a note. Options: 5/10/15/20 cards, difficulty, style (Q&A, term & definition, quiz), hints. Flip-card study mode with progress, got-it/review tracking, shuffle, and a summary. Decks can be saved (stored as notes).
- **Tasks (background)** – hand the AI a job (Plan / Research / Write / Custom) and keep working; result lands in the list, optionally as a note. A corner pill shows running jobs.
- **Workspaces + Team Chat** – create workspaces (left rail), invite people by username, shared notes/board/tasks, team chat with `@ai`.
- **Plans** – Freemium / Lite / Plus / Pro with limits (section 7).
- **Search (Ctrl/Cmd+K)**, **Help** page, **Settings** (profile photo, username).
- Fully responsive: sidebar layout on desktop, bottom tab bar on phones.

## 3. Repository layout

**What gets deployed (repo root):**

```
/
├─ index.html        markup: login, app shell, all panels and dialogs
├─ style.css         the single "Sage" cozy theme + responsive rules
├─ app.js            all app logic (bundled + minified build of src/app.js + src/lib.js)
├─ plans.js          plans, limits, upload rules, Appwrite config, payment links (kept readable on purpose)
├─ favicon.png       logo
├─ api/
│  └─ jaltron.js     serverless API (AI + image upload)
├─ firestore.rules   Firestore security rules (paste into Firebase console)
├─ package.json      {"type":"module"}  (required so api/jaltron.js can use `export default`)
├─ .gitignore
└─ README.md
```

**Readable sources** (keep these in a `src/` folder in the repo and build from them): `index.html`, `style.css`, `app.js`, `lib.js`, `plans.js`, `jaltron.js`. `lib.js` (icons, markdown renderer, PDF export, text cleanup) is merged into the deployed `app.js` by the build.

## 4. How it works

```
Browser ──(Google sign-in)──► Firebase Auth
   │
   ├──(read/write, realtime)──► Firestore      notes, boards, chats, workspaces…
   ├──(upload/delete files)───► Appwrite       attachments (direct from browser)
   └──(POST /api/jaltron)─────► Vercel function ─► Groq → Groq #2 → Gemini   (AI)
                                              └─► ImgBB                       (images)
```

- `app.js` is one module, organised by `// ---------- section ----------` comments: auth, appearance/settings, navigation/home, workspaces, notes, attachments, AI chats, team chat, background tasks, flashcards, board, focus timer, command palette, voice/preview/rename, profile photo, plans, pickers, reader.
- UI is plain DOM: `const $ = (id) => document.getElementById(id)`. Panels are `<section class="panel" id="p-NAME">`; nav buttons use `data-p="NAME"`; `go(NAME)` toggles them.
- **Scope**: `scope === "me"` means the personal space (`u/{uid}`); otherwise it is a workspace id (`w/{id}`). `base()` returns the active document, and notes/tasks/cards/team-chat are sub-collections of it. Realtime `onSnapshot` listeners are re-created in `setScope()`.
- **AI calls** go through `ai(prompt, system, max)`, which enforces the daily plan limit, calls `/api/jaltron`, and cleans the text with `tidy()` (LaTeX → Unicode, odd spaces, `:emoji:` codes).
- **Saving data compactly**: `pack(obj, isUpdate)` drops empty values (`""`, `false`, `null`, `[]`); on updates it turns them into `deleteField()`. Missing field = default.
- **Never show internals to users**: the UI must not mention Firestore, UIDs or how data is stored.

### API contract (`POST /api/jaltron`, JSON body)

| Request | Response |
|---|---|
| `{ prompt, system?, max?, provider? }` | `200 { reply, engine }` |
| `{ action: "upload_image", imageBase64 }` | `200 { url, thumb }` |

`max` = max output tokens (clamped 300–4000, default 1500). Errors: `405` wrong method, `400` bad input, `500` missing env var, `502` all AI keys failed. Failover order: Groq `GROQ_KEY` → Groq `GROQ_KEY2` → Gemini `GEMINI_KEY` (`provider: "gemini"` flips the order; the UI no longer exposes it).

## 5. Data model (Firestore)

Field names are deliberately short. Empty values are not stored.

```
u/{uid}                      user
   un    username (3–24, a-z 0-9 _, unique-checked by the app)
   ts    created (unix seconds)        ph   photo URL, or "0" = skipped/none
   plan  "lite" | "plus" | "pro"  (absent = free)
   aid   date of last AI use (YYYY-MM-DD)   ain  AI requests used that day
   fu    attachment count    fb  attachment bytes
 u/{uid}/n   notes     u/{uid}/t  tasks     u/{uid}/k  board cards     u/{uid}/c  AI chats

w/{workspaceId}              workspace
   n name   o owner uid   m [member uids]   mu {uid: username}   ts created
 w/{id}/n notes   w/{id}/t tasks   w/{id}/k cards   w/{id}/c team chat
```

| Doc | Fields |
|---|---|
| **Note** | `t` title · `b` body (Markdown, ≤8000) · `ic` emoji · `pin` · `img` cover URL · `fl` attachments `[{i: Appwrite file id, n name, s bytes, t mime, u uploader uid}]` · `tg` tags · `tag:"ai"` if AI-made · `fc` flashcards `[{q,a,h?}]` · `ts` created · `ed` edited · `by` author (workspaces only) · `col` legacy colour |
| **Task** | `p` prompt · `k` type · `s` status `r`unning/`d`one/`e`rror · `o` output or error · `ts` · `dn` finished · `by` |
| **Card** | `t` title · `d` details · `s` 0 todo/1 doing/2 done · `p` priority 0–2 · `du` due `YYYY-MM-DD` · `as` assignee username · `ts` · `by` |
| **Chat** | `t` title · `m` `[{r:"u"\|"a", m}]` (last 60) · `ts` created · `up` updated |
| **Team message** | `m` text · `u` sender name · `uid` sender uid (`"ai"` for AI) · `ai:1` · `ts` |

**Rules** (`firestore.rules`): signed-in users can read user docs (needed for invites/username checks); you can only write your own; personal sub-collections are owner-only; workspaces are readable by members only; members can invite, only the owner can remove others/rename/delete; workspace notes/tasks/cards are member read-write; team chat is member read + create-only (no edits/deletes, no posting as someone else except `uid:"ai"`).

## 6. Third-party accounts you need

1. **Firebase** – create a project → Authentication → enable **Google** → Authorized domains: add your Vercel domain(s) and custom domain. Create Firestore (production mode) → paste `firestore.rules` → Publish. Copy the web-app config into the `initializeApp({...})` call in `app.js` (these client keys are public by design; security comes from the rules).
2. **Appwrite** – create a project and a Storage bucket. Put the endpoint, project id and bucket id in `AW` in `plans.js`. In the project add a **Web platform** with your Vercel hostname (CORS). Bucket settings: allow `create` for role *Any*, max file size ≥ 5 MB, allowed extensions `pdf, png, jpg, jpeg, webp, txt, docx`. (Files are uploaded with `read("any")` and `delete("any")`.)
3. **ImgBB** – get an API key (profile photos + note cover images).
4. **Groq** – one or two API keys (second is an automatic backup). **Google AI Studio** – a Gemini key (final fallback). At least one key is required.
5. **Razorpay** (optional, for paid plans) – create a payment link per plan and paste the URLs into `PAY` in `plans.js`.

## 7. Plans and limits (`plans.js`)

| Plan | Price | Attachments | Per file | Storage | AI / day | Workspaces owned |
|---|---|---|---|---|---|---|
| Freemium | free | 5 | 2 MB | 10 MB | 15 | 1 |
| Jaltron Lite | ₹19/mo | 25 | 3 MB | 75 MB | 50 | 3 |
| Jaltron Plus | ₹49/mo | 100 | 4 MB | 250 MB | 150 | 10 |
| Jaltron Pro | ₹99/mo | 300 | 5 MB | 600 MB | 500 | 50 |

Free-plan PDF exports carry a "Made with Jaltron" footer. To upgrade someone today, set `plan` on their `u/{uid}` document to `lite`, `plus` or `pro`. Edit limits in `PLANS`; allowed file types are in `TYPES` (and are checked by extension **and** MIME type).

## 8. Deploy: GitHub → Vercel (step by step)

1. **Prepare the repo** with the layout in section 3. `package.json`:
   ```json
   { "name": "jaltron", "private": true, "type": "module" }
   ```
   `.gitignore`:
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
3. **Import into Vercel** → *Add New → Project → Import Git Repository*. Framework preset: **Other**. No build command, output directory = root (`.`). Deploy.
4. **Environment variables** (Project → Settings → Environment Variables, all environments, then **Redeploy**):

   | Name | Purpose |
   |---|---|
   | `GROQ_KEY` | primary AI key |
   | `GROQ_KEY2` | backup AI key (optional) |
   | `GEMINI_KEY` | final fallback (optional) |
   | `IMGBB_KEY` | image uploads |

   Never put these in the repo or in front-end code.
5. **Allow the domain**: add your `*.vercel.app` domain and any custom domain to Firebase *Authorized domains* and to the Appwrite Web platform.
6. **Smoke test**: sign in with Google → pick a username → create a note → send an AI chat message → attach a small PDF → set a profile photo → create a workspace. Every push to `main` redeploys automatically.

## 9. Local development and building

Open the folder with any static server **and** the Vercel dev server (the API needs it):

```bash
npm i -g vercel
vercel dev            # serves the static files and /api/jaltron on http://localhost:3000
```
Add `http://localhost` / `localhost:3000` to Firebase Authorized domains, and put the keys in a local `.env` (git-ignored) or via `vercel env pull`.

**Production build** (from the readable `src/` files; output goes to the repo root):

```bash
npm i -D esbuild html-minifier-terser
npx esbuild src/app.js --bundle --minify --charset=utf8 --format=esm --external:https://* --external:./plans.js --legal-comments=none --outfile=app.js
npx esbuild src/style.css --minify --charset=utf8 --outfile=style.css
npx esbuild src/jaltron.js --minify --charset=utf8 --format=esm --outfile=api/jaltron.js
npx html-minifier-terser --collapse-whitespace --conservative-collapse --remove-comments --minify-css true -o index.html src/index.html
cp src/plans.js plans.js
```
`plans.js` is deliberately **not** bundled so payment links and limits stay editable.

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

**How to add an AI feature**: call `ai(prompt, system, max)` (counts toward the daily limit). For JSON output, ask for "ONLY a JSON array", parse defensively (see `parseCards`, which salvages truncated output), and raise `max` up to 4000.

**Pitfalls**: the user-doc rule only validates `un`; keep Appwrite ids (`fl[].i`) in notes so files can be deleted with the note; usage counters (`fu`, `fb`, `ain`) are updated client-side with `increment()`.

## 12. Known limitations (be honest about these)

- **Plan and AI limits are enforced in the browser.** A technically skilled user can edit their own `plan` field (the rules allow writing their own user doc) or call `/api/jaltron` directly. Fix: verify the Firebase ID token in the API function, keep `plan` in a server-written collection (Razorpay webhook + Firebase Admin SDK), and rate-limit per user.
- `/api/jaltron` currently has **no authentication**, so anyone who finds the URL can spend your AI quota.
- Appwrite files are public-readable and deletable by anyone who knows the file id (ids are random 32-char strings).
- Usernames are unique only by an app-side check (a race is theoretically possible), and user docs are readable by any signed-in user.
- Deleting a workspace leaves its sub-collections orphaned (unreadable, still stored).
- Payments are not automated: after a Razorpay payment, set `plan` manually.
- No offline mode; the AI models named in `api/jaltron.js` may need updating over time.

## 13. Troubleshooting

| Symptom | Likely cause / fix |
|---|---|
| "No API keys found" | Add `GROQ_KEY` / `GEMINI_KEY` in Vercel and redeploy |
| "IMGBB_KEY is not configured" | Add `IMGBB_KEY` and redeploy |
| `/api/jaltron` 404 | File must be `api/jaltron.js` at the repo root; redeploy |
| API returns a syntax error about `export` | `package.json` needs `"type": "module"` |
| Google popup fails / "unauthorized domain" | Add the domain under Firebase → Authentication → Authorized domains |
| "Missing or insufficient permissions" | Publish `firestore.rules`; check the collection is covered |
| Attachment upload fails | Appwrite: add the Web platform hostname, bucket create permission, extension list, max size |
| "Daily AI limit reached" | Resets the next day; upgrade the plan |
| Invite says "No user with that username" | The person must sign in once and choose a username first |
| Changes don't show after deploy | Hard-refresh; the browser may cache `app.js` |

## 14. Ideas for later

Streaming AI replies · Razorpay webhook to activate plans automatically · server-side limits and auth on the API · calendar view for cards · roles (viewer/editor) · activity feed · recurring tasks and reminders · file chat (ask questions about an attachment).
