# Review of my peer's project

Reviewed: https://github.com/lost-in-paradise/webdev-121326019
Commit: 21ac5a3
Run locally in Docker (her Dockerfile) with a local Postgres in a review codespace. Test accounts were created on the local copy only.

## How I reviewed it

- Two independent agent passes with Gemini CLI (gemini-3.5-flash-lite), each in a new session, read only (no edits, no commands), the folder left untrusted so the project's own MCP server and settings were not loaded.
  - Pass A: authorization, the MCP server, secrets and setup.
  - Pass B: the model feature, UI and accessibility (three items from docs/UI.md), layers, error handling and tests.
- Then my own checks: reading the code, and requests with curl against the local Docker copy (two organizers, a member's MCP token, twelve wrong sign-ins, response headers). Nothing was run against the live site.

## Findings

| ID | Area | Finding | Evidence | Severity | Found by | Verdict |
|---|---|---|---|---|---|---|
| R1 | Secrets / setup | The seed creates member@, organizer@ and admin@club.test with the password `password123`, prints it to the log, and on conflict overwrites `password_hash`. READINESS.md says the seed accounts exist on the live site with changed passwords, so running `npm run seed` against production again silently resets the admin's password to `password123`. There is no `NODE_ENV` guard. | `scripts/seed.js` lines 12–14 and 27–30; `READINESS.md` line 54 | medium | Pass A (A2) | confirmed |
| R2 | Authentication | No limit on sign-in attempts: anyone can try passwords for one e-mail as fast as the server answers. | 12 wrong passwords for member@club.test on the local copy: `401` twelve times, never `429`; no rate limiter in `src/app.js` or `src/routes/auth.js` | medium | me (no agent) | confirmed |
| R3 | Model feature | No limit on calls to the model. `POST /api/events/poster` sends an image of up to 4 MB to Gemini (default `gemini-3.8-flash`) on every call, and any organizer can call it in a loop, so the cost has no ceiling. The size and type checks are there; a per-user limit is not. | `src/routes/events.js` line 259; `src/services/poster.js` lines 44–52 check only type and size; no limiter in `src/app.js`. Checked in the code only, so as not to spend her key. | medium | me (no agent) | confirmed |
| R4 | Security headers | No `X-Frame-Options` (the pages can be framed, clickjacking) and no `X-Content-Type-Options: nosniff`; the server also announces `X-Powered-By: Express`. | `curl -sI http://localhost:3000/login` on the local copy: only `X-Powered-By`, `Cache-Control`, `ETag` and content headers | low | me (no agent) | confirmed |
| R5 | Sessions | `express-session` has no store, so it uses the default MemoryStore: every restart or deploy signs every user out, and memory grows with each session (the library warns it is not for production). | `src/app.js` lines 25–33: `session({ secret, resave, saveUninitialized, cookie })` with no `store` | low | me (no agent) | confirmed |
| R6 | UI | Dates are shown with `toLocaleString()`, so they include seconds and follow whatever locale the browser has, for example `19.12.2026 г., 0:26:50`. Pass B said dates were "formatted readably". | `public/events.html` line 97, `public/event-details.html` line 95, `public/event-signups.html` line 181, `public/admin-users.html` line 115; seen on the local copy | low | me (no agent) | confirmed |
| R7 | Authorization | Suspicion checked: can one organizer edit or see the sign-ups of another organizer's event? It cannot. | Made org2@club.test an organizer through the admin API, then as org2: `PUT /api/events/3` → `403 You do not have permission`, `GET /api/events/3/signups` → `403`, and event 3 still has its title. The services check `event.organizer_id === user.id` (`src/services/events.js` lines 164–168, 259–263, 281–285). | — | Pass A said correct; checked by me | false positive |
| R8 | MCP server | Suspicion checked: does the MCP server give a member more than the web app? It does not. | Empty `MCP_TOKEN`: `Invalid MCP token`, exit code 1. A member's token (`npm run mcp:token -- member@club.test`) calling `list_event_registrations` for event 3: `isError: true`, `You do not have permission`. The tools call the same services as the HTTP routes. | — | Pass A said correct; checked by me | false positive |
| R9 | MCP server | Pass A: `list_upcoming_events` calls `getUpcomingEvents()` without the user's id, so `is_signed_up` is never filled. True, but the tool's text never shows `is_signed_up`, so nothing the user sees is wrong. | `src/mcp/tools.js` lines 38–45 | low | Pass A (A1) | false positive |
| R10 | MCP server | Pass A: the course MCP server in `mcp-server/` has no token. The course check requires its tools to answer without one, and it reads only the course files, not the project's database. | `mcp-server/server.js`; the course's `check.mjs` | — | Pass A (A3) | false positive |
| R11 | Layers | Test hooks live in the production service: `setPosterStub`, `setPosterTimeout` and a module-level `modelCalled` flag in `poster.js`. A stub set by one test stays for the whole process, and the state is shared between requests. It works, but passing the client in (as an argument) would keep test code out of production. | `src/services/poster.js` lines 3–27 | low | me (no agent) | unsure |

## Precision per pass

- Pass A (authorization, MCP, secrets): 3 findings, 1 real. A2 became R1 (confirmed); A1 (R9) and A3 (R10) were false positives. Precision 1 of 3. It also said authorization and the MCP server were correct, and my own requests confirmed both (R7, R8).
- Pass B (model, UI, layers, errors, tests): 0 findings, so precision cannot be computed (0 of 0). In its own areas it missed R3 (no limit on model calls) and R6 (dates with seconds), and R11 was in a file it read.
- Together the agents found 1 of the 6 confirmed problems.

## What no agent found

R2, R3, R4, R5 and R6 were found by no agent, only by me. All of them are something missing rather than something wrong: no rate limiter, no security headers, no session store, no date format. Both passes read the code that exists and judged it correct, and neither looked for code that should be there and is not. Pass B also took docs/UI.md at its word. Three of the five were proved only by sending real requests to the running copy (R2, R4) or by looking at the page (R6), which the read-only passes never did.

## What I told Ani privately

R1 first, because it touches the live site: do not run `npm run seed` against the production database again, and guard the seed with `NODE_ENV`.

## Replies to the review of my project

Ani reviewed my project at commit 492ee67 (14 December). Each point is either fixed (a failing test committed first, then the fix) or disputed with evidence.

- R1, R2 (MCP list_files and find_lecture answer without a token) – disputed. Evidence: mcp-server/check.mjs, which runs in npm test and in CI, requires find_lecture and a second tool to answer without a token ("12/12 checks passed"). Both tools read only the public course files and never touch the database; nothing about users or sign-ups is reachable through them.
- R3 (cancelling someone else's sign-up answers 403, not 404) – disputed. SPEC AC-23 asks for 403 NotOwner on purpose, and the test "AC-23: user B (member) or organizer trying to delete user A sign-up answers 403 NotOwner and row stays" proves it. Sign-up ids are sequential numbers; knowing that id 6 exists reveals no name and no event. Changing to 404 would change the specification for very little gain.
- R4 (no limit on model calls) – fixed: 6f21447 test(R4) → 2b89e64 fix(R4). One user may ask for 10 suggestions in 15 minutes; the 11th answers 429 TooManyRequests.
- R5 (no length limit on text sent to the model) – fixed: 0d68a02 test(R5) → 1ae2ae3 fix(R5). Title and place up to 200 characters, notes up to 1000; longer text answers InvalidEventInput and the model is never called.
- R6 (buttons under 44 px) – fixed in 833da22 (min-height 44px on buttons and .btn), measured in DevTools and recorded in docs/UI.md.
- R7 (no limit on sign-in attempts) – fixed: 4946b53 test(R7) → d5c97ba fix(R7). Ten failed sign-ins per 15 minutes per address; the 11th answers 429, successful sign-ins are not counted.
- R8 (sign-in time reveals which e-mails have accounts) – fixed: 00f59c3 test(R8) → ae46120 fix(R8). Before the fix an unknown e-mail took 9.0 ms and a known one with a wrong password 95.4 ms; now an unknown e-mail is compared against a dummy bcrypt hash and both take about the same.
- R9 (no security headers) – fixed: 87bec0a test(R9) → 14afe56 fix(R9) (helmet, CSP off because the pages use inline module scripts). `curl -sI https://webdev-121326025.onrender.com/health` now shows x-frame-options SAMEORIGIN and x-content-type-options nosniff.
- R10 (MCP server logs to stderr) – false positive, as Ani marked it. stdout must carry only the protocol; check.mjs tests exactly that ("nothing but protocol on stdout").
- R11 (no 72-byte maximum for passwords) – fixed: 67d6ce4 test(R11) → cead002 fix(R11). Passwords over 72 bytes (bcrypt's limit) answer WeakPassword; the hint on the register page says so.
- R12 (demo users with a known password) – already covered by AC-49: demo users are created only when NODE_ENV is not production; test "AC-49: production seed (demoUsers: false) has 1 club, 4 events, and no demo users". The live site has no @example.com users.
- R13 (a member can open /events/new) – false positive, as Ani marked it. The page opens, but POST /api/events answers 403 NotClubOrganizer (test AC-8); the rule is on the server.
- R14 (a past event opens by id) – false positive, as Ani marked it. Reading is allowed; signing up, cancelling and editing a past event answer EventInPast (tests AC-21, AC-26, AC-34).
- R15 (docs/UI.md not filled) – fixed in c9fb2d4 (every item ticked with how it was checked, 15 screenshots in docs/ui).