# Jaltron

**Jaltron is an AI workspace for notes, plans and teamwork.** Users sign in with Google, then write notes, run a Kanban board, chat with an AI, generate flashcards, run background AI tasks, and share workspaces with other people. It is a static web app (plain HTML/CSS/JS, no framework) plus one serverless API function, hosted on **Vercel**, with data in **Firebase**.

> This file is written for humans **and** AI assistants. If you are an AI editing this project, read sections 4, 5 and 11 first.

---

## 1. Quick facts

| Thing | Value |
|---|---|
| Frontend | `index.html` + `style.css` + `app.js` (ES modules, no framework, no build required to run) |
| Backend | Vercel serverless functions in `api/`: `jaltron` (AI + image upload), `account` (orders, workspaces, team-chat AI), `admin` (admin tools) |
| Auth | Firebase Authentication, **Google sign-in only**. Every API call is verified with the user's Firebase ID token |
| Database | Firebase Firestore (rules in `firestore.rules`) |
| File attachments | Appwrite Storage (REST, no SDK) |
| Profile / cover images | ImgBB (uploaded through the API function, key stays server-side) |
| AI models | Groq (`openai/gpt-oss-20b`) with automatic failover to Gemini (`gemini-3.5-flash-lite`) |
| Subscriptions | Manual: users place an order in the app, contact you on Discord / pratr.vercel.app, and an admin approves it (30 days) |
| Admin | `/admin.html` — orders, users, plans (admin accounts listed in `ADMIN_UIDS`) |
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
│  ├─ _lib.js        shared server code: Firebase Admin, token check, AI, plan logic
│  ├─ jaltron.js     POST /api/jaltron   AI + image upload
│  ├─ account.js     POST /api/account   order, create workspace, team-chat AI
│  └─ admin.js       POST /api/admin     admin tools (admin UIDs only)
├─ firestore.rules   security rules (paste into the Firebase console)
├─ package.json      type: module + firebase-admin dependency
├─ .gitignore
└─ README.md
```

**Readable sources** (keep in `src/` in the repo and build from them): `index.html`, `admin.html`, `style.css`, `app.js`, `lib.js`, `admin.js`, `plans.js`. The `api/` files are shipped readable. `lib.js` (icons, markdown, PDF export, text cleanup) is merged into the built `app.js`.

## 4. How it works

```
Browser ──(Google sign-in)──► Firebase Auth
   │
   ├──(realtime read/write)──► Firestore      notes, boards, chats, workspaces…
   ├──(upload/delete files)──► Appwrite       attachments (direct from the browser)
   └──(POST + ID token)──────► Vercel functions ─► Groq → Groq #2 → Gemini    AI
                                              ├─► ImgBB                        images
                                              └─► Firestore (Admin SDK)        plans, usage, orders, workspaces
```

- `app.js` is one module organised by `// ---------- section ----------` comments (auth, settings, navigation/home, workspaces, notes, attachments, AI chats, team chat, tasks, flashcards, board, focus timer, command palette, voice/preview, profile photo, plans, pickers, reader).
- UI is plain DOM: `const $ = (id) => document.getElementById(id)`. Panels are `<section class="panel" id="p-NAME">`, nav buttons use `data-p="NAME"`, and `go(NAME)` switches them.
- **Scope**: `scope === "me"` is the personal space (`u/{uid}`); otherwise it is a workspace id (`w/{id}`). `base()` returns the active document; notes, tasks, cards and team chat are its sub-collections. Realtime listeners are rebuilt in `setScope()`.
- **Server-side enforcement**: the API verifies the user's Firebase ID token on every call. The plan, daily AI usage, orders and workspace creation are handled only by the server (`s/{uid}`, `o/{orderId}` and `w/` cannot be written from the browser). Attachment counters are checked by the security rules against the plan.
- **AI calls** use `ai(prompt, system, max)` → `/api/jaltron`, then `tidy()` cleans the text (LaTeX → Unicode, odd spaces, `:emoji:` codes).
- **Compact saving**: `pack(obj, isUpdate)` drops empty values (`""`, `false`, `null`, `[]`); on updates it becomes `deleteField()`. A missing field means the default.
- **Never show internals to users**: no mention of the database, IDs or how data is stored.

### API contract (all `POST`, JSON, header `Authorization: Bearer <Firebase ID token>`)

| Endpoint | Body | Response |
|---|---|---|
| `/api/jaltron` | `{ prompt, system?, max? }` (`max` 300–4000, default 1500) | `{ reply, engine }` · `429` daily limit reached |
| `/api/jaltron` | `{ action: "upload_image", imageBase64 }` | `{ url, thumb }` |
| `/api/account` | `{ a: "order", plan }` | `{ id }` – places a pending order (max 3 pending) |
| `/api/account` | `{ a: "ws", n }` | `{ id }` – creates a workspace within the plan limit |
| `/api/account` | `{ a: "tai", w }` | `{ ok }` – posts an AI reply into workspace `w`'s team chat |
| `/api/admin` | `{ a: "me" \| "stats" \| "orders" \| "users" \| "setplan" \| "approve" \| "cancel" \| "revoke", … }` | admin UIDs only, else `403` |

AI failover order: Groq `GROQ_KEY` → Groq `GROQ_KEY2` → Gemini `GEMINI_KEY`. Errors: `400` bad input, `401` not signed in, `403` not allowed, `429` limit, `502` AI provider failed.

## 5. Data model (Firestore)

Field names are deliberately short. Empty values are not stored.

```
u/{uid}                      user
   un    username (3–24, a-z 0-9 _, unique-checked by the app)
   ts    created (unix seconds)        ph   photo URL, or "0" = skipped/none
   fu    attachment count    fb  attachment bytes
 u/{uid}/n   notes     u/{uid}/t  tasks     u/{uid}/k  board cards     u/{uid}/c  AI chats
s/{uid}                      subscription + usage (written by the server only)
   plan  "lite" | "plus" | "pro"   exp  valid until (unix s)   aid  IST date of last AI use   ain  AI requests that day
o/{orderId}                  payment order (written by the server only)
   u uid · un username · p plan · a amount (paise) · s c(pending) / p(aid) / x(cancelled)
   ts created · pid payment reference · pa paid at · exp plan valid until · m 1 if added manually · by admin uid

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

## 6. Third-party accounts you need

1. **Firebase** – create a project → Authentication → enable **Google** → Authorized domains: add your Vercel domain(s) and custom domain. Create Firestore (production mode) → paste `firestore.rules` → Publish. Copy the web-app config into `initializeApp({...})` in `app.js` and `admin.js` (client keys are public by design). Then Project settings → **Service accounts → Generate new private key**; paste the whole JSON as one line into the `FIREBASE_SERVICE_ACCOUNT` env var.
2. **Appwrite** – create a project and a Storage bucket. Put the endpoint, project id and bucket id in `AW` in `plans.js`. Add a **Web platform** with your Vercel hostname (CORS). Bucket: allow `create` for role *Any*, max file size ≥ 5 MB, extensions `pdf, png, jpg, jpeg, webp, txt, docx`.
3. **ImgBB** – API key for profile photos and note cover images.
4. **Groq** – one or two API keys; **Google AI Studio** – a Gemini key (final fallback). At least one is required.

## 7. Plans, payments and the admin page

| Plan | Price | Attachments | Per file | Storage | AI / day | Workspaces owned |
|---|---|---|---|---|---|---|
| Freemium | free | 5 | 2 MB | 10 MB | 15 | 1 |
| Jaltron Lite | ₹19/mo | 25 | 3 MB | 75 MB | 50 | 3 |
| Jaltron Plus | ₹49/mo | 100 | 4 MB | 250 MB | 150 | 10 |
| Jaltron Pro | ₹99/mo | 300 | 5 MB | 600 MB | 500 | 50 |

Edit limits and prices in `PLANS` (`plans.js`, used by both the app and the server). The attachment limits are also written into `firestore.rules` (`maxFiles`, `maxMb`) — keep both in sync. Free-plan PDF exports carry a "Made with Jaltron" footer.

**Buying a plan** – the Plans page shows a big notice: *talk in the Discord server or on PRATR.VERCEL.APP to buy*. After paying you, the user's flow is:
1. On **Plans**, press **Order this plan** → the server creates a pending order `o/JAL-…` and the page lists it with its **order ID** (a user can have at most 3 pending orders).
2. The user sends you that order ID (Discord or the website) together with the payment.
3. You open the admin page, search the order ID and press **Approve…** → the plan activates for **30 days** (`s/{uid}`); paying again for the same plan extends the current expiry. When the time runs out the user is back on Freemium.

**Admin page** – open `https://YOUR-DOMAIN/admin.html`, sign in with Google. If the account isn't an admin, the page shows its account ID — put it in `ADMIN_UIDS` (comma-separated) and redeploy.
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
   | `FIREBASE_SERVICE_ACCOUNT` | service-account JSON on one line |
   | `ADMIN_UIDS` | admin account ids, comma-separated |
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

**How to add an AI feature**: call `ai(prompt, system, max)` (counts toward the daily limit). For JSON output, ask for "ONLY a JSON array", parse defensively (see `parseCards`, which salvages truncated output), and raise `max` up to 4000.

**Pitfalls**: the user-doc rule only validates `un`; keep Appwrite ids (`fl[].i`) in notes so files can be deleted with the note; file counters `fu`/`fb` are updated by the browser (and checked by the rules); the plan, AI usage and orders live in `s/` and `o/`, which only the server writes — never write them from the client.

## 12. Troubleshooting

| Symptom | Likely cause / fix |
|---|---|
| "No API keys found" | Add `GROQ_KEY` / `GEMINI_KEY` in Vercel and redeploy |
| "IMGBB_KEY is not configured" | Add `IMGBB_KEY` and redeploy |
| `/api/jaltron` 404 | File must be `api/jaltron.js` at the repo root; redeploy |
| API returns a syntax error about `export` | `package.json` needs `"type": "module"` |
| API 500 "Something went wrong" | Check Vercel function logs; usually `FIREBASE_SERVICE_ACCOUNT` is missing or not valid one-line JSON |
| "Not an admin" on `/admin.html` | Copy the account ID shown on that page into `ADMIN_UIDS` and redeploy |
| Plan didn't change after paying | Admin → Orders → search the order ID → **Approve…** (the order must still be pending) |
| Google popup fails / "unauthorized domain" | Add the domain under Firebase → Authentication → Authorized domains |
| "Missing or insufficient permissions" | Publish `firestore.rules`; check the collection is covered |
| Attachment upload fails | Appwrite: add the Web platform hostname, bucket create permission, extension list, max size |
| "Daily AI limit reached" | Resets the next day; upgrade the plan |
| Invite says "No user with that username" | The person must sign in once and choose a username first |
| Changes don't show after deploy | Hard-refresh; the browser may cache `app.js` |

## 13. Ideas for later

Streaming AI replies · calendar view for cards · roles (viewer/editor) · activity feed · recurring tasks and reminders · file chat (ask questions about an attachment).
