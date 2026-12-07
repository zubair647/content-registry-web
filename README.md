# CipherSchools Content Registry — Web (Next.js)

An internal tool for CipherSchools Ops to **log** content (webinars, industrial
sessions, documents, sheets), **search** it in plain language, and manage
**semester tags** and **user logins**.

This is a [Next.js](https://nextjs.org) (App Router, TypeScript) rebuild of the
original Google Apps Script app, deployable to **Vercel**. It keeps the **same
Google Sheet** as its database — nothing is migrated. The app reads and writes
that spreadsheet through the Google Sheets API using a **service account**.

> ✅ The existing admin login and all existing records keep working: the
> password-hashing scheme is a byte-for-byte port of the original backend.

---

## What you need to provide to go live

You will create/obtain four things (all free). The steps below walk through each
one in detail.

| # | Thing | Where it goes |
|---|-------|---------------|
| 1 | A **Google Cloud project** with the **Google Sheets API** enabled | — |
| 2 | A **service account** + its **JSON key file** (download once) | gives you items 3 & 4 below |
| 3 | The service account **email** | env var `GOOGLE_SERVICE_ACCOUNT_EMAIL` |
| 4 | The service account **private key** | env var `GOOGLE_PRIVATE_KEY` |
| 5 | **Share the existing spreadsheet** with the service account email (as **Editor**) | — |
| 6 | *(optional)* A **Gemini API key** for smarter search | env var `GEMINI_API_KEY` |

The spreadsheet ID is already known and fixed:

```
1q1uPLGsts6J19z6zN3S7F85RjJrNpxA_Fr-SbPLdGIg
```

---

## Part A — Create the Google Cloud service account

A "service account" is a robot Google account the app logs in as. It will read
and write your sheet on the app's behalf.

### A1. Create (or pick) a Google Cloud project
1. Go to <https://console.cloud.google.com/>. Sign in with the Google account
   that should own this (your CipherSchools Google account is fine).
2. At the top, click the **project dropdown** → **New Project**.
3. Name it e.g. `content-registry` and click **Create**. Wait a few seconds,
   then make sure that project is selected in the top dropdown.

### A2. Enable the Google Sheets API
1. In the search bar at the top, type **"Google Sheets API"** and open it.
2. Click **Enable**. (If it says "Manage", it's already enabled — good.)

### A3. Create the service account
1. Left menu (☰) → **APIs & Services** → **Credentials**.
2. Click **+ Create Credentials** → **Service account**.
3. **Service account name**: e.g. `content-registry-app`. Click **Create and
   continue**.
4. On "Grant this service account access" — you can **skip** this (click
   **Continue**), then **Done**. (No project roles are needed; access comes from
   sharing the sheet in Part B.)

### A4. Download the JSON key
1. Still on the **Credentials** page, under **Service Accounts**, click the
   service account you just made.
2. Open the **Keys** tab → **Add key** → **Create new key**.
3. Choose **JSON** → **Create**. A `.json` file downloads to your computer.
   **Keep this file private — it is a password. Do not commit it to GitHub.**

Open that JSON file in any text editor. You need two fields from it:
- `client_email` — looks like `content-registry-app@your-project.iam.gserviceaccount.com`
- `private_key` — a long block starting with `-----BEGIN PRIVATE KEY-----`

---

## Part B — Share the spreadsheet with the service account

This is the step people forget. Without it, the app gets a **403 / permission**
error.

1. Open the existing spreadsheet:
   <https://docs.google.com/spreadsheets/d/1q1uPLGsts6J19z6zN3S7F85RjJrNpxA_Fr-SbPLdGIg/edit>
2. Click the green **Share** button.
3. Paste the service account's **`client_email`** (from the JSON).
4. Set its role to **Editor**.
5. **Untick** "Notify people" and click **Share** / **Send**.

That's it — the robot account can now read and write the four tabs
(`Records`, `Semesters`, `Users`, `Sessions`). The schema is already in place;
do not rename the tabs or the header row.

---

## Part C — Run it locally (optional, to test before deploying)

You need [Node.js](https://nodejs.org) 18.18+ installed (Node 20 or 22
recommended).

1. In a terminal, from this project folder, install dependencies:
   ```bash
   npm install
   ```
2. Create your local env file from the template:
   ```bash
   cp .env.example .env.local
   ```
3. Open `.env.local` and fill in the values:
   - `SHEET_ID` — already set to the correct spreadsheet.
   - `GOOGLE_SERVICE_ACCOUNT_EMAIL` — the `client_email` from the JSON.
   - `GOOGLE_PRIVATE_KEY` — the `private_key` from the JSON, as a **single
     line** with real line breaks replaced by `\n`, wrapped in double quotes.
     The easiest way: copy the whole `"private_key": "..."` value (including the
     surrounding quotes and all the `\n` sequences) straight out of the JSON
     file. It already has `\n` in it. Example shape:
     ```
     GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMIIEvQIBADAN...\n-----END PRIVATE KEY-----\n"
     ```
   - `GEMINI_API_KEY` — optional (see Part E). Leave blank to use the built-in
     keyword search.
4. Start the dev server:
   ```bash
   npm run dev
   ```
5. Open <http://localhost:3000>. Sign in with the existing admin login
   (`zubair.ahmed@cipherschools.com`) and its password.

To confirm a production build compiles:
```bash
npm run build
```

---

## Part D — Push to GitHub and deploy to Vercel

The app is deployed by connecting the GitHub repo to Vercel. Vercel builds and
hosts it, and gives you a URL.

### D1. Put the code on GitHub
If this folder is not already a GitHub repo, create one. With the
[GitHub CLI](https://cli.github.com/) (`gh`):
```bash
git init
git add .
git commit -m "Initial commit: Content Registry (Next.js)"
gh repo create content-registry-web --private --source=. --remote=origin --push
```
Or with the GitHub website: create a new **private** repo named
`content-registry-web`, then follow GitHub's "push an existing repository"
instructions.

> `.gitignore` already excludes `.env.local`, `node_modules`, and any
> `*-key.json` / `service-account*.json` files, so your secrets won't be
> committed. Double-check that your downloaded service-account JSON is **not**
> inside this folder before pushing (keep it somewhere else).

### D2. Import into Vercel
1. Go to <https://vercel.com/> and sign in with GitHub.
2. Click **Add New… → Project**.
3. **Import** the `content-registry-web` repo. Vercel auto-detects Next.js — no
   build settings to change.
4. Before clicking **Deploy**, expand **Environment Variables** and add the same
   keys you put in `.env.local`:

   | Name | Value |
   |------|-------|
   | `SHEET_ID` | `1q1uPLGsts6J19z6zN3S7F85RjJrNpxA_Fr-SbPLdGIg` |
   | `GOOGLE_SERVICE_ACCOUNT_EMAIL` | the `client_email` |
   | `GOOGLE_PRIVATE_KEY` | the `private_key` (quoted, with `\n` — same as local) |
   | `GEMINI_API_KEY` | *(optional)* your Gemini key |

   > **Tip for `GOOGLE_PRIVATE_KEY` in Vercel:** paste the value **including** the
   > surrounding double quotes and the `\n` sequences, exactly as it appears in
   > the JSON file. The app un-escapes the `\n` into real newlines at runtime.
5. Click **Deploy**. After a minute you'll get a URL like
   `https://content-registry-web.vercel.app`.
6. Open it and sign in. Done.

Any later `git push` to the repo's main branch redeploys automatically.

---

## Part E — (Optional) Gemini-powered search

Search works out of the box using a deterministic keyword parser. If you add a
**Gemini API key**, queries are first interpreted by Gemini (model
`gemini-2.0-flash`) into structured filters (type, semester, months, keywords);
if the key is missing or the call fails, it silently falls back to the keyword
parser. **Gemini never fetches or invents records** — it only translates the
query into filters; the actual filtering always runs against your sheet.

Get a key at <https://aistudio.google.com/app/apikey> and set it as
`GEMINI_API_KEY` locally and in Vercel.

---

## How it works (for maintainers)

- **Data layer** (`src/lib/sheets.ts`, `src/lib/data.ts`): server-only; talks to
  the Google Sheet via the Sheets API (service account / JWT auth). Mirrors the
  original Apps Script helpers (`readObjects_`, `appendRow`, cell updates, row
  deletes) and all domain logic (records, duplicate detection, semesters/tags,
  search, users, sessions).
- **Auth** (`src/lib/crypto.ts`, `src/lib/session.ts`): custom ID + password
  login. On success a random session token is issued; its **hash** + a 7-day
  expiry are stored in the `Sessions` tab, and the raw token is set as an
  **httpOnly cookie**. Expired sessions are pruned on access.
  - Password hashing = `base64( SHA-256 iterated 1000× starting from the UTF-8
    bytes of "salt|password" )` — a byte-for-byte port of `hashPassword_` in the
    original `Code.gs`, so existing users keep working.
  - Run `npm run hash:test` to see the hashing vectors and determinism checks.
- **Server Actions** (`src/app/actions.ts`): every mutation/read is a server
  action that validates the session cookie first; the `Users` screen actions
  additionally require `role === 'admin'`. The service-account key and the
  Sheets client never reach the browser.
- **UI** (`src/app/`): the design is a faithful port of the original —
  Plus Jakarta Sans, orange `#F28E1C` + charcoal `#2A2D3A`, the sticky top bar,
  role-aware sidebar↔top-tabs at 900px, cards, chips, modals, and the success
  toast.

### Data schema (do not change)
- `Records`: `id, type, title, date, semester, link, description`
- `Semesters`: `name`
- `Users`: `userId, passwordHash, salt, role, displayName, active, createdAt`
- `Sessions`: `tokenHash, userId, createdAt, expiresAt`

### Notes / gotchas
- The `Sessions` tab grows as people log in and prunes expired rows on access;
  it's safe to clear it manually (everyone just has to sign in again).
- Rate limits: the Sheets API is quota-limited. The app batches reads where it
  can; heavy concurrent use could hit limits, but normal ops usage is well
  within free quota.
- Roles are "soft": anyone who can log in gets Capture / Search / Tags; only
  admins also see Users.
