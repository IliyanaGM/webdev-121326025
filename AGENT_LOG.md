# Agent log

One entry per agent session, newest at the bottom. Be honest: what went wrong is the useful part.

<!-- Copy this block for each session:

## YYYY-MM-DD · <short title>
- Goal:
- Delegated:
- Checkpoints:
- Went wrong:
- Changed by hand:

-->

## 2026-10-22 · Exercise 1: connecting Gemini and the description experiment
- Goal: Connect my MCP server to Gemini CLI and test how the tool description affects tool choice.
- Delegated: Asked "What does lecture 7 cover?" without naming the tool, once with the normal description and once with a vague one.
- Checkpoints: /mcp showed my-project connected with find_lecture and list_files; Gemini called find_lecture(number: 7) and the answer came from my server.
- Went wrong: Login first asked for an API key instead of Google sign-in.
- Changed by hand: Changed the find_lecture description to "A tool about the course." and then restored it.

## 2026-11-05 · Exercise 2: checking AGENTS.md
- Goal: Check that the agent reads AGENTS.md.
- Delegated: Asked it to quote the "Always ask before" list and the commands word for word.
- Checkpoints: Compared the answer with the file.
- Went wrong: Nothing; it listed all nine lines and the three commands correctly.
- Changed by hand: Nothing.

## 2026-11-05 · Exercise 2: first attempt at the slice 1 plan
- Goal: A plan for slice 1.
- Delegated: A plan only, no code.
- Checkpoints: None; it never produced a plan.
- Went wrong: Hit the usage limit on gemini-3.8-flash; switched to gemma-4-31b-it, which ran for 11 minutes with no result.
- Changed by hand: Stopped the session; /stats was not recorded.

## 2026-11-06 · Exercise 2: slice 1 plan and step 1 (database)
- Goal: Plan slice 1, then build the tables with seed data.
- Delegated: The plan, then the migrations, the seed and the server start.
- Checkpoints: Read the plan; read every file before it was written; ran npm start; opened the tables in Neon.
- Went wrong: The plan included tests and in-memory sessions (removed them); it read files it did not need (checks for exercises 3 to 5); it asked to print DATABASE_URL (declined); the codespace has no PostgreSQL; "type": "module" was missing; the seed created a new club and duplicated the events on every start.
- Changed by hand: Moved the database to Neon with DATABASE_URL in Codespaces secrets; added "type": "module" to package.json; added mcp-server/package.json with "type": "commonjs", because "type": "module" broke the exercise 1 MCP server.

## 2026-11-06 · Exercise 2: fixing the duplicated seed
- Goal: Starting the app must not create a new club and new events each time.
- Delegated: Migration 002 with UNIQUE on clubs.name, and a seed.js change.
- Checkpoints: Read both changes before they were written; deleted the duplicate club in Neon; ran npm start twice and checked the tables.
- Went wrong: Nothing; after two starts there is one club and four events.
- Changed by hand: Deleted club 2 (and events 5 to 8) in the Neon SQL Editor.

## 2026-11-06 · Exercise 2: slice 1 step 2, sign-in (first session)
- Goal: The sign-in layers.
- Delegated: userRepository, authService, requireAuth, authRoutes, login.html.
- Checkpoints: Read every file before it was written.
- Went wrong: Gemini froze while choosing an external editor; I closed the terminal; /stats was not recorded.
- Changed by hand: authRoutes.js (401 instead of 400, a generic message for server errors, session.regenerate, only userId in the session); requireAuth.js (req.originalUrl instead of req.path).

## 2026-11-06 · Exercise 2: slice 1 step 2, sign-in (login.html and server.js)
- Goal: The sign-in page, and wiring the sessions and routes into server.js.
- Delegated: login.html with a waiting state and error messages; express-session with connect-pg-simple; /login, /events, /api/auth.
- Checkpoints: Read login.html and server.js before they were written; checked with grep that SESSION_SECRET comes from the environment; curl to /events (302) and /api/auth/me (401); signed in with a wrong and a right password; signed out.
- Went wrong: It tried to run npm test, which only checks the MCP server (declined); its instructions said to set SESSION_SECRET=test-secret in the command instead of using the secrets already in the environment.
- Changed by hand: Nothing in this session.

## 2026-11-06 · Exercise 2: slice 1 step 3, upcoming events list
- Goal: GET /api/events and the /events screen.
- Delegated: Only future events, free places, the page behind requireAuth (not in public/), the four states, the Sign out button.
- Checkpoints: Read the files before they were written; signed in and saw three events without the past one; deleted a row in Neon and it disappeared from the screen; Sign out.
- Went wrong: It tried to run checks/ex3.mjs (exercise 3, declined) and npm start inside the session (declined); eventService returned the free places twice (freePlaces and free_places).
- Changed by hand: Removed free_places; added a redirect to /login on 401 in events.html.

## 2026-11-30 · Exercise 3: questions on the slice 2 criteria
- Goal: Find refusal cases my sign-up criteria did not cover.
- Delegated: Only questions: it read SPEC.md and was told not to write or change the criteria.
- Autonomy: Read files and answer in chat; no file changes, no commands.
- Checkpoints: I answered each question myself and wrote the criteria by hand.
- Went wrong: Nothing; question 1 (a full event) was already covered by AC-3 and AC-11.
- Changed by hand: Added AC-25 (cancelling a sign-up that does not exist → 404) and AC-26 (cancelling after the event → 409); widened AC-20 (an id that is not a number → 404, not 500) and AC-23 (an organizer also gets 403 on someone else's sign-up).

## 2026-11-30 · Exercise 3: sign up for an event and cancel it
- Goal: The slice 2 feature from the database to the screen, with tests for every AC it fulfils.
- Delegated: The plan, then one step at a time: migration, service with its rule test, endpoints with API tests, authorization, UI.
- Autonomy: Alone only inside the one step I give it; it stops at the end of each step and waits. Every file change and every command needs my "Allow once", never "always". It must stop and ask before anything under "Always ask before" in AGENTS.md, and it never runs npm start or git.
- Checkpoints: I review the written plan before any code; I read every file before allowing it; npm test with fail 0 and git diff --staged before every commit; the always-ask list.
- Went wrong:
- Changed by hand:

### The plan (after review)
Implements event sign-up and cancellation with tests first, named error classes, transaction locking (AC-11), app.js/server.js separation, NODE_ENV=test database isolation and --test-concurrency=1. Tests come first and must fail before the code exists; each step ends in a commit.

1. **Database connection, migration and app/server split**
   - Create: `migrations/003_not_null_sign_ups.sql`, `src/app.js`. Change: `src/server.js`, `src/data/db.js`.
   - `db.js` uses TEST_DATABASE_URL only when NODE_ENV is "test"; otherwise DATABASE_URL.
   - Migration 003 adds NOT NULL to `sign_ups.event_id` and `sign_ups.user_id`.
   - `src/app.js` builds the Express app; `src/server.js` runs migrations and seed, then listens.
2. **Service layer, rule tests and the CI PostgreSQL service**
   - Create: `src/services/errors.js`, `src/data/signUpsRepository.js`, `test/helpers.js`, `test/eventService.test.js`. Change: `src/data/eventRepository.js`, `src/services/eventService.js`, `package.json`, `.github/workflows/ci.yml`.
   - CI: a postgres:16 service in the test job.
   - `npm test` sets NODE_ENV=test, runs `node --test --test-concurrency=1`, then the MCP check.
   - A test helper runs the migrations and empties the tables before the tests.
   - Service tests first for AC-2, AC-3, AC-4, AC-5, AC-11, AC-20 to AC-26; an id that is not a positive integer throws EventNotFound or SignUpNotFound (404), never 400.
   - Error classes EventNotFound, EventInPast, EventFull, AlreadySignedUp, SignUpNotFound, NotOwner; `signUpForEvent` and `cancelSignUp` use a transaction with SELECT ... FOR UPDATE on the event for AC-11; `getUpcomingEvents()` returns my sign-up status and id per event.
3. **API endpoints and route tests**
   - Create: `test/api.test.js`. Change: `src/routes/eventRoutes.js`.
   - API tests first, with the built-in fetch on a random port.
   - POST /api/events/:id/sign-ups, DELETE /api/sign-ups/:id (204) and GET /api/events; named errors mapped to 401, 403, 404, 409, 201, 204, 200.
4. **Authorization and ownership**
   - Change: `test/api.test.js`, `src/services/eventService.js`.
   - Tests for AC-23 (403 on someone else's sign-up) and AC-24 (401 without signing in); the NotOwner check lives in the service.
5. **UI on /events**
   - Change: `src/views/events.html`.
   - Sign up or Cancel per event, from the sign-up status and id that GET /api/events returns.

Dependencies added: none.

Changed during review: sign_ups already existed, so migration 003 only adds NOT NULL instead of creating the table again; added AC-25 and AC-26, which the plan had left out; one named error class per rule instead of generic ones, and tests check the class; DELETE answers 204; GET /api/events returns my sign-up id per event so the UI can show Cancel; split app.js from server.js so the API tests can start the app; the test database is used only when NODE_ENV=test, because TEST_DATABASE_URL is always set in the codespace and npm start must not use it; test files run one at a time because they share one database; the CI PostgreSQL service moved to the first step that needs it; removed test files I had not asked for and the status code 400.