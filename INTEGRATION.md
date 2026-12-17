# How the ROF LMS frontend and backend work together

Two independent repositories, deployed separately:

| | Repository | Hosting | Production address |
|---|---|---|---|
| Frontend (Next.js 16) | `ROFFRONTENDTEST` | Vercel (only; Netlify removed 2026-11-24) | `https://lms.rwandaolympiadfoundation.org` |
| Backend (NestJS, Prisma) | `ROFBACKENDTEST` | Render (+ Neon PostgreSQL, Cloudflare R2, Resend) | `https://rofbackendtest.onrender.com` |

The same text is kept in both repositories (`INTEGRATION.md` in the frontend,
`docs/INTEGRATION.md` in the backend).

## Request paths

```
Browser ──(same origin)──► Vercel site /api/*  ──rewrite proxy──► Render backend /api/v1/*
Browser ──(cross-origin, uploads only)──────────────────────► Render backend /api/v1/*
Backend ──► Resend (e-mail) · Neon (database) · R2 (files)
```

- **API calls** use `/api/v1/...` on the frontend's own origin. The rewrite in
  `next.config.ts` (`API_PROXY_TARGET`) proxies them to the backend, on Vercel
  and locally. No CORS is involved.
- **File uploads** (multipart) go straight to the backend
  (`NEXT_PUBLIC_API_UPLOAD_ORIGIN`), because the hosting proxy limits bodies to
  a few MB and the backend accepts up to 50 MB. They send the bearer token
  only (no cookies). The backend allows them through `CORS_ORIGINS`, and the
  frontend's CSP allows that one origin in `connect-src`.
  Multipart requests are sent with `XMLHttpRequest` (fetch cannot report upload
  progress); one progress box (`app/components/ui/UploadProgress.tsx`) shows the
  percentage for every upload and warns before the tab is closed mid-upload.
  Pickers check the file type (extension), size and count before sending; the
  backend checks the real type from the content.
- **Downloads** (`/file` endpoints, CSV exports) go through the proxy with the
  bearer token and are saved from a `blob:` URL. No storage (R2) address or
  credential ever reaches the browser: files are streamed by the backend.

## Authentication

- `POST /auth/login` returns a 15-minute **access token** (kept in memory by
  the frontend, sent as `Authorization: Bearer`) and sets the **refresh
  cookie** `rof_refresh`: httpOnly, `SameSite=Strict`, path `/api/v1/auth`,
  `Secure` in production. It works because the proxy keeps everything on one
  origin.
- On a 401 the frontend calls `POST /auth/refresh` once (single-flight across
  tabs) and retries; refresh tokens rotate on every use, and reuse revokes the
  session. `POST /auth/logout` ends it.
- Roles: `STUDENT`, `MENTOR` (shown as "Coach"), `ADMIN`. The backend enforces
  every permission (403 `FORBIDDEN`); the frontend only hides what a role
  cannot use (`GET /me/permissions`).

## Errors

Every backend error has one shape, which the frontend's `ApiError` reads:

```json
{ "statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED",
  "message": "Request validation failed.", "details": ["…"], "requestId": "…" }
```

## E-mail links

The backend builds links from its `APP_URL` (the frontend's address):
`/reset-password?token=…`, `/activate?token=…`, `/login`, and deep links such
as `/assignments/:id`. The frontend serves each of these routes.

## Settings that must match

| Backend (Render) | Frontend (Vercel project Environment Variables) |
|---|---|
| `APP_URL` = `https://lms.rwandaolympiadfoundation.org` | — |
| `CORS_ORIGINS` = `https://lms.rwandaolympiadfoundation.org` (exact, no trailing slash; no `*.netlify.app` any more) | `NEXT_PUBLIC_API_UPLOAD_ORIGIN` = backend address |
| service address `https://rofbackendtest.onrender.com` | `API_PROXY_TARGET` = backend address |

## Features the backend announces (`GET /api/v1` capabilities)

A screen that needs a newer backend appears only when the backend lists its capability. The frontend therefore works
against an older backend; merge and deploy the backend first. The capabilities added on 2026-11-22
(`lib/api/capabilities.ts`, `KNOWN_FEATURES`) are:

| Capability | What appears | Backend routes |
|---|---|---|
| `olympiadLevels` | Olympiad level card with history (user page, student profiles); bulk "Set the Olympiad level" | `GET/PUT /admin/students/:id/olympiad-level` (students.classifyLevel) |
| `adminDivisions` | Divisions page: create, suggested grades, activate or deactivate, courses offered; coaches' "Assign many courses"; live levels in Test Management | `GET /divisions`, `POST/PATCH /admin/divisions…`, `GET/PUT /admin/divisions/:id/courses`, `POST /admin/mentor-assignments/bulk` |
| `studentOverview` | Student profile pages `/<portal>/profiles/:id`; names in lists open them | `GET /students/:id/overview` |
| `customReports` | Reports → Custom reports (builders); Shared reports (coaches, Head Coaches, teachers) | `/reports…` (reports.build to build; grants decide the rest) |
| `tableLayouts` | Users list: columns per role tab, saved layouts, sortable headers | `/me/table-layouts/:table`, `/admin/table-layouts/:table`; `GET /admin/users?sort=&order=` |
| `subscribers` | Home page footer "Subscribe to ROF news" band; `/unsubscribe` page; Administration → Subscribers (list, import, export, mailings) | `POST /public/subscribe`, `POST /public/unsubscribe`; `/admin/subscribers…` (subscribers.manage) |

## Test results (2026-11-07)

**Local, both apps running, browser-equivalent requests through the frontend's `/api` proxy, uploads cross-origin as in production:**

- 39/39 general journeys: public pages, error shape, student login → refresh cookie (httpOnly, Strict, `/api/v1/auth`) → silent refresh with rotation → logout, 403 for other roles, coach upload → publish → student download byte-for-byte, disguised executable refused (`FILE_TYPE_NOT_ALLOWED`), admin dashboard/reports/CSV.
- 26/26 assessment workflow: coach drafts an assignment with a brief → admin publishes → student downloads the brief and uploads a solution (re-upload = revision 2) → admin assigns a coach → coach downloads the solution, marks 16/20 with written feedback and a feedback file (score above maximum refused) → admin approves and publishes → student sees score, percentage, feedback, downloads the feedback file; internal notes hidden; notifications and unread counter; students cannot mark, coaches cannot publish.
- 12 MB direct upload with CORS preflight; foreign origins refused.

**Production (read-only or approved):**

- Backend `/health`: database up, storage up; health is ~300 ms slower than a database-only call, consistent with a live R2 bucket check.
- CORS: `https://roflms.netlify.app` allowed, with credentials.
- E-mail: an approved password-reset e-mail to the admin was **delivered** by Resend from `Rwanda Olympiad Foundation <info@rwandaolympiadfoundation.org>`; its link points to `https://roflms.netlify.app/reset-password?token=…`.
- **Frontend (historical observation, 2026-11-07): `https://roflms.netlify.app` served Netlify's "Page not found" on every path.** A clean build of frontend `main` stopped with "API_PROXY_TARGET must be set…" (reproduced); the `feature/production-readiness` branch sets it in `netlify.toml` and builds cleanly from a fresh clone. *Update 2026-11-12:* the site no longer answers "Page not found": it serves the app built from `main` (its CSP has no upload origin, so this branch is not deployed yet). This branch reaches production through pull request #4.

Not yet possible: browser tests on the live site (needs the fixed frontend deployed), and a live upload to R2 (needs a production coach or admin login).

**Production build in a real browser (2026-11-07, headless Microsoft Edge; local `next start` of the Netlify build, API → live Render backend): 39/39**

- 8 public pages × phone (375 px), tablet (768 px), desktop (1366 px): no horizontal overflow, no broken images, every image has `alt`, every form field labelled, no script errors, **no CSP violations** (after the fix below).
- Signed-out visits to student, coach and admin pages redirect to `/login?next=…`.
- `/api` proxy: live statistics 200; session check without a cookie 401 (handled, no error shown).
- Wrong credentials: "Invalid username or password." shown, page stays on `/login`. Invalid activation link: "Link not valid" with a resend form.
- Uploads as the Netlify site sends them: CORS preflight from `https://roflms.netlify.app` → 204; a 9 MB multipart POST to Render → 401 with the CORS header (≈ 9 s, nothing stored); a foreign origin is refused. The CSP `connect-src` allows exactly the backend.
- Fixed: next/image's inline `style="color:transparent"` violated the strict CSP on every page (console errors); images now use `app/components/ui/Image.tsx`, which omits it.
