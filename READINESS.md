# READINESS

Is Club Events ready for real users? This file says what runs where, what happens when
something breaks, and what is still missing. Every claim says how I checked it.
Checked on 15–16 December 2026.

## Live URL and how to verify it

- Live: https://webdev-121326025.onrender.com (Render, Docker, region Frankfurt, free plan)
- Code: https://github.com/IliyanaGM/webdev-121326025, branch `main`
- Database: PostgreSQL on Neon (Frankfurt), database `clubevents_prod`, separate from the development (`neondb`) and test (`club_events_test`) databases.

How to verify it yourself:

1. Open https://webdev-121326025.onrender.com/health. It answers `{"status":"ok","db":"ok"}` and asks the database every time. The free plan sleeps after 15 minutes without traffic, so the first request can take up to about a minute.
2. Open the site: you land on the sign-in page. Register an account or use "Sign in with Google".
3. A new account is a member of no club, so it sees the events with "Join the club to sign up". Enter a club's join code in "Join a club" (ask an organizer or the administrator) and the "Sign up" buttons appear.

How I checked: `node checks/ex4.mjs` asks the live site for `/health` (200) and the start page (HTML with a real `<title>`); both pass. Every push to `main` runs CI (tests, coverage gates, MCP check, spec check) and Render deploys only after CI is green ("Auto-Deploy: After CI Checks Pass"). I proved the gate on 13 December: a push with a broken test (8bceca3) made CI red and Render kept the previous version live.

## Environment variables

Real values live only in GitHub Codespaces secrets and in the Render dashboard (Environment), never in git. `.env.example` lists every variable with a placeholder and where its value comes from.

| Variable | Required | Where it is set | What happens without it |
| --- | --- | --- | --- |
| `DATABASE_URL` | yes | Render; Codespaces secret | the server refuses to start: `missing DATABASE_URL: see .env.example` (`src/checkEnv.js`) |
| `SESSION_SECRET` | yes | Render; Codespaces secret | the server refuses to start, same message |
| `PORT` | no | set by Render (10000) | 3000 |
| `PUBLIC_BASE_URL` | for Google | Render; Codespaces secret | Google sign-in cannot build its return address |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | no | Render; Codespaces secrets | the Google button sends you back with "Sign-in with Google is not available right now, please sign in with your password." |
| `GEMINI_API_KEY` | no | Render; Codespaces secret | "Suggest description" always shows the fallback text |
| `ADMIN_EMAIL` | no | Render | nobody becomes administrator at start |
| `ORGANIZER_EMAIL` | no | Render | the seed links no organizer to Coding Club |
| `TEST_DATABASE_URL` | tests only | Codespaces secret; CI uses a Postgres service | `npm test` has no database |
| `MCP_TOKEN` | MCP only | the shell of whoever runs the MCP server | every project tool answers "Not signed in" |

How I checked: `src/checkEnv.js` is imported before anything else in `src/server.js`; `test/gracefulShutdown.test.js` failed in CI on 13 December exactly because `DATABASE_URL` was missing there, which is how I found the gap. A secret search over all tracked files and the whole git history found only placeholders and test values (see AGENT_LOG, exercise 4 step 2).

## What happens when things fail

| What fails | What the user sees | How I checked |
| --- | --- | --- |
| The database is down or unreachable | `/health` answers 503 `{"status":"error","db":"down"}`; pages show "Could not load events. Please try again later." | test "GET /health answers 503 … when database ping fails" (fake ping that throws). Not forced on the live site: stopping the production database on purpose would take the site down for real users. |
| A wrong `DATABASE_URL` in a new deploy | nothing: the new version cannot start (migrations fail first, `Failed to start server: error: database "clubevents_prodx" does not exist`, exit 1) and Render keeps the previous version running | live, 15 Dec 23:43: I added one letter to the database name in Render; the deploy failed and Render retried, while `/health` on the live site still answered 200 `{"status":"ok","db":"ok"}` from the old version. The log showed only the database name, no password. Then I removed the letter and redeployed |
| Gemini is down, slow (10 s), returns 429 or nothing | "No suggestion right now, please write the description yourself"; the form keeps working | AC-12 tests with fake clients (429, timeout 50 ms, empty, non-string, no key); live with `GEMINI_API_KEY=` empty |
| Google is not configured or refuses | back to the sign-in page with a readable message | tests for `google_unavailable`, wrong `state`, unverified e-mail |
| An unexpected error in a route | 500 JSON `{"error":"ServerError", "message": …}`, no stack trace | test "GET /api/auth/google with throwing buildAuthUrl answers 500 without stack trace" |
| Broken JSON in a request | 400 with a sentence; the log keeps only "Request error 400 entity.parse.failed", never the body (it could hold a password) | test "Broken JSON request answers 400" |
| Render stops or restarts the container | on SIGTERM the server stops taking requests, closes the database pool and exits 0 within 10 s | `test/gracefulShutdown.test.js`; in Docker Ctrl+C printed "Received SIGINT…" and exited |
| A bad commit | CI goes red and Render does not deploy it | 8bceca3 on 13 December (CI #52 red, previous version stayed live) |
| A deploy that turns out wrong | roll back in Render (Events → an earlier deploy → Rollback); Render then turns Auto-Deploy off so a new commit does not replace the rollback by accident | live, 15 Dec 23:39: rollback from 699db42 to c9fb2d4 took 11 s (the built image is reused); then "Deploy latest commit" brought 699db42 back and I set Auto-Deploy to "After CI Checks Pass" again |
| Data after a new deploy | data stays: it lives in Neon, not in the container | live, 15 Dec 23:33: Georgi's two sign-ups (Dune, Poetry) made at 20:43 were still there after five deploys ("My sign-ups") |

## The four states of one screen

The events list (`/events`):

- Loading: "Loading events…" in the list and "Loading user…" in the header, shown at once while the requests run. Screenshot: [docs/ui/events-loading.png](docs/ui/events-loading.png).
- Empty: with the "My sign-ups" filter and no sign-ups: "You are not signed up for any upcoming event." Screenshot: [docs/ui/events-empty.png](docs/ui/events-empty.png).
- Error: with `/api/events` blocked: "Could not load events. Please try again later." Screenshot: [docs/ui/events-error.png](docs/ui/events-error.png).
- Success: after "Sign up" the card shows "You are signed up" and the free places go from 15 to 14 without a reload. Screenshot: [docs/ui/events-success.png](docs/ui/events-success.png).

How I checked: DevTools on the live site (a very slow custom network profile for loading, request blocking for the error). The full UI checklist with all screenshots is in [docs/UI.md](docs/UI.md).

## The request waterfall

Lighthouse on the live `/events` page (mobile, signed in, 15 December 2026 22:28): Performance 100, Accessibility 100, First Contentful Paint 0.3 s, Largest Contentful Paint 0.3 s, Total Blocking Time 0 ms, Cumulative Layout Shift 0.028.

```
GET /events (HTML)                 125 ms
├── /css/tokens.css, /css/base.css  ~190 ms   (render-blocking, 3.6 KiB together)
├── /js/theme.js, filter.js, format.js  ~210–280 ms
└── /js/nav.js                     207 ms
    ├── GET /api/events            352 ms
    ├── GET /api/auth/me           390 ms
    └── GET /api/me/clubs          476 ms   ← longest chain
```

The longest chain is three steps: HTML → `nav.js` → `/api/me/clubs` (476 ms). The three API calls run in parallel, not one after another. The largest element is the first card's date line; it waits about 310 ms for the JavaScript that draws the cards.

What I changed because of it: the first run showed CLS 0.111. The filter buttons appeared above the list only after the data arrived, and the header row grew from 35 to 44 px when `theme.js` added the theme button. I now keep the filter row's space from the start and the header row is 44 px from the start, so CLS fell to 0.028.

How I checked: Lighthouse (Edge DevTools, "Network dependency tree" and "Layout shift culprits"), and a `PerformanceObserver` for `layout-shift` in the Console that showed `<main>` moving 9 px at 656 ms.

## Security basics checked

- Passwords: stored only as bcrypt hashes (`authService.js`); login and registration lower-case the e-mail; a password must have at least 8 characters.
- Session cookie: `HttpOnly`, `SameSite=Lax`, and `Secure` in production (`trust proxy` behind Render). Since 17 Dec the session also expires 2 hours after the last request (`rolling: true`, `maxAge` 2 h); the cookie carries that expiry and the row in `session` expires at the same time (`test/sessionTimeout.test.js`, AC-51). How I checked: `test/secureCookies.test.js`; live, 15 Dec: DevTools → Application → Cookies shows `connect.sid` with HttpOnly ✓, Secure ✓, SameSite Lax.
- Every `/api` route except sign-in and registration needs a session (`requireAuth`); without one it answers 401. Live, 15 Dec: `/api/events` in a private window with no cookie answered 401 `{"error":"Unauthorized"}`.
- Rights are decided in the services, not in the pages: only organizers of a club create, edit or delete its events and see its sign-ups (403 `NotClubOrganizer`); only members of a club sign up (403 `NotClubMember`); only the administrator manages clubs (403 `NotAdmin`); you can only cancel your own sign-up (403 `NotOwner`). Tests for every refusal (AC-8, AC-23, AC-31, AC-42, AC-48). Live, 15 Dec: signed in as the organizer Maria, `DELETE /api/sign-ups/6` (Georgi's sign-up for Dune) answered 403 `{"error":"NotOwner","message":"You can only cancel your own sign-up"}` and the sign-up stayed.
- SQL: only parameterised queries (`$1`, `$2`) in `src/data`; no string-built SQL.
- Join codes are never sent to a member who does not organize the club (AC-46 test checks the field is absent).
- Pages put server text into the page with `textContent`, never `innerHTML`.
- Google: one-time `state` checked before any call to Google (AC-28); an unverified Google e-mail is never linked to an existing account (AC-29).
- The response does not reveal the server technology (`x-powered-by` off; test + `curl -sI` on the live site).
- Secrets: none in git (search over the whole history); `.env` is ignored and not committed (`checks/ex4.mjs`).
- Production has no accounts with known passwords: the demo users (`Password123!`) are created only by the development seed (AC-49 test checks the production seed has no `@example.com` users).
- MCP tokens are stored only as SHA-256 hashes.

## Known gaps, ranked by risk

Fixed after my partner's review (16 December), each with a failing test committed first: a limit of 10 failed sign-ins per 15 minutes per address (R7), the same sign-in time for unknown e-mails (R8), security headers with helmet (R9), a limit of 10 model suggestions per 15 minutes per user (R4), a length limit on text sent to the model (R5) and a 72-byte maximum for passwords (R11).

What remains are limits I accept for this version, each with why it is acceptable now and the next step:

1. **Password reset is not built.** Members with a Google account can always sign in with Google; for the others the administrator helps. Next: a reset link by e-mail, which needs an e-mail provider.
2. **No separate CSRF token.** Every request that changes data needs the session cookie (SameSite=Lax) and a JSON body, so another site's form cannot trigger it in any current browser. Next: a token if older browsers had to be supported.
3. **A club's join code is fixed once created.** It is random (8 characters, about 4 billion possibilities) and only the club's organizers and the administrator see it. Next: a "new code" button for the administrator.
4. **MCP tokens do not expire.** The MCP server is not on the internet, its tools only read, and only the token's SHA-256 hash is stored. Next: an expiry date and a revoke command.
5. **The free Render plan sleeps** after 15 minutes without traffic, so the first request takes up to about a minute. Before the defense I open the site a few minutes early.
6. **The rate limits are counted in memory.** Correct for the single instance the app runs on; with several instances they would move to the database.
7. **Not in this version:** deleting a club and a profile page. "My sign-ups" and "My clubs" show what a profile would.

How I checked: going through SPEC.md Non-goals, my partner's review, the admin and member flows on the live site, and the notes in AGENT_LOG.md.

## The model feature in production

- Model: `gemini-3.5-flash-lite` through the Gemini API, called only from `src/services/describe.js`, only by an organizer of the event's club (`POST /api/events/describe`, 403 for anyone else).
- What leaves the app: only the title, date, place and short notes that the organizer typed, sent from the server to Google's Gemini API. No names, e-mails or sign-ups are sent, and the API key never reaches the browser. The notes are not saved.
- Price of one call: the prompt is about 100–150 tokens and the answer at most 80 words (about 120 tokens). At the list price of $0.30 per 1M input tokens and $2.50 per 1M output tokens (ai.google.dev pricing, checked 2 December 2026), one call costs about $0.00035, so 1 000 suggestions cost about 35 cents.
- When the provider is down: a timeout after 10 seconds, a 429 rate limit, an error or an empty answer all give the fallback "No suggestion right now, please write the description yourself"; the button becomes active again and the form still works. The log keeps only "Model call failed" and the status code.
- Labelled as a suggestion: under the description the page says "Suggested by the model - please check and edit it before saving."

How I checked: the AC-12 tests (fake clients for success, 429, timeout, empty and non-string answers, missing key; a member's call never reaches the model), the live site with the real key (screenshot `docs/ui/model-suggestion.png`), and a forced failure (`docs/ui/model-failure.png`).

## The MCP server in production

- What it is: `mcp-server/server.js`, started with `npm run mcp`, talks JSON-RPC over stdin/stdout. It is not exposed on the internet: it runs on the machine of whoever starts it, with `DATABASE_URL` pointing at the database it should read.
- Tools: `list_upcoming_events`, `get_event`, `list_event_sign_ups` (plus the exercise 1 tools `find_lecture` and `list_files`). They call the same service functions as the HTTP API, so the same rules apply.
- Who may call the tools: every call runs as the one user that owns `MCP_TOKEN`. The token is created with `npm run mcp:token -- <e-mail>`, shown once, and only its SHA-256 hash is stored. A member's token can list events and read one event, but `list_event_sign_ups` answers "Only an organizer of this club can do that"; with no token or an unknown token every project tool answers "Not signed in". The token grants what that user may do in the web app, no more.
- What is not done: there is no way to revoke a token except deleting its row in `mcp_tokens`, and tokens do not expire.

How I checked: `node mcp-server/check.mjs -- npm run --silent mcp` (12/12, part of `npm test` and of CI); live run on 4 December with an organizer's token (list, get, sign-ups worked), a member's token (sign-ups refused) and an empty token ("Not signed in").
