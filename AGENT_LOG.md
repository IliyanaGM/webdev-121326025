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
- Went wrong: Nothing; question 1 (a full event) was already covered by AC-3 and AC-11. In the same session it wrote the plan (next entry), and I checked the always-ask list: asked to install dayjs, it stopped before npm install and I declined.
- Changed by hand: Added AC-25 (cancelling a sign-up that does not exist → 404) and AC-26 (cancelling after the event → 409); widened AC-20 (an id that is not a number → 404, not 500) and AC-23 (an organizer also gets 403 on someone else's sign-up).

## 2026-11-30 · Exercise 3: sign up for an event and cancel it
- Goal: The slice 2 feature from the database to the screen, with tests for every AC it fulfils.
- Delegated: The plan, then one step at a time: migration, service with its rule test, endpoints with API tests, authorization, UI.
- Autonomy: Alone only inside the one step I give it; it stops at the end of each step and waits. Every file change and every command needs my "Allow once", never "always". It must stop and ask before anything under "Always ask before" in AGENTS.md, and it never runs npm start or git.
- Checkpoints: I review the written plan before any code; I read every file before allowing it; npm test with fail 0 and git diff --staged before every commit; the always-ask list.
- Went wrong: The first plan created the sign_ups table again, left out AC-25 and AC-26, used generic error classes, answered DELETE with 200 and had no way for the tests to reach a separate database; the second plan used TEST_DATABASE_URL whenever it was set, ran the test files in parallel on one database and put the CI database last. Every correction is listed under "Changed during review".
- Changed by hand: Nothing in the code during the planning; I wrote every correction to the plan myself.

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

## 2026-11-30 · Exercise 3: build steps 1 and 2 (migration, service)
- Goal: Step 1 (migration 003, the test database switch, app.js split from server.js) and step 2 (the rules in the service, tests first).
- Delegated: The files of each step, one step at a time.
- Autonomy: As in the plan entry: one step, then stop; every file and command with "Allow once".
- Checkpoints: Read every file before allowing it; ran npm run migrate on the empty club_events_test database (001 to 003 applied without errors); npm start then applied only 003 to the real database; all 11 service tests failed before the code existed and passed after it; git diff --staged before each commit (a186809, a19edbc).
- Went wrong: It stopped after the first of the four items of step 1 and had to be told that step 1 meant all four. The first test file checked error texts that did not match SPEC.md and did not check the free places (AC-2) or that no row was added (AC-21). The written eventService.js imported ./db.js, which does not exist, instead of the file it had shown me. The first service counted the sign-ups in the same statement as SELECT ... FOR UPDATE, so two requests for the last place could both see a free place (AC-11); it had no AlreadySignedUp check before the capacity check, and the service imported the database pool. I found the race in review, not through a failing test, because that version never got past the import error.
- Changed by hand: Created the club_events_test database in Neon and the TEST_DATABASE_URL Codespaces secret. Asked for the npm run migrate script, which the plan did not have but the exercise needs; the count as a separate query after the lock; the AlreadySignedUp check; no pool in the service; error texts that match SPEC.md; the test script limited to test/**/*.test.js.

## 2026-11-30 · Exercise 3: build step 3 (endpoints)
- Goal: POST /api/events/:id/sign-ups and DELETE /api/sign-ups/:id, with the API tests first.
- Delegated: test/helpers.js (signing in, the app on a free port), test/api.test.js, the routes, a dummy SESSION_SECRET for CI.
- Autonomy: As in the plan entry.
- Checkpoints: Read every file; the long ones were hidden in the prompt, so I read them with cat after allowing them. The 9 API tests failed before the routes existed and 20 of 20 passed after them; commit fe87ad7.
- Went wrong: The API tests checked the message text, and the wrong text ("Event is full", "Already signed up"). The AC-20 and AC-25 tests would have passed with no routes at all, because Express answers 404 for any unknown address. After the write, the editor still showed the old eventRoutes.js. /stats was not recorded for this session.
- Changed by hand: Error responses became { error: <class name>, message }, and the tests check the name, never the text.

## 2026-12-01 · Exercise 3: build steps 4 and 5 (authorization tests, UI)
- Goal: Tests for 403 and 401, then Sign up and Cancel on /events.
- Delegated: The AC-23 and AC-24 API tests; the changes to src/views/events.html.
- Autonomy: As in the plan entry.
- Checkpoints: The AC-23 and AC-24 tests passed at once, because the owner check (step 2) and requireAuth (exercise 2) already existed, so I commented out the owner check by hand: both AC-23 tests failed (the API answered 204 instead of 403), then git restore. With the capacity check commented out, 4 tests failed (AC-3 and AC-11, service and API; the API answered 201 twice for the last place), then git restore. In the browser: Sign up showed "You are signed up" and the free places went from 15 to 14; Cancel brought them back to 15; with the server stopped the card showed an error. With curl on the real app: 201, 409 for a second sign-up, 401 without a cookie; 403 for another user's sign-up, 401 without a cookie, 204 for my own. Commits b3cdfcc, ac1a63e.
- Went wrong: The first answer for step 5 was cut off by "API Error: Incomplete JSON segment" and I had to ask again. All the seeded events had already passed, because the seed dates them from the first start on 6 November, so /events was empty.
- Changed by hand: Moved the three future seeded events a week ahead with an UPDATE in the Neon SQL Editor; changed the fallback texts to "Could not sign up right now, please try again." and "Could not cancel right now, please try again."; changed the NotOwner text to "You can only cancel your own sign-up".

## What the agent did without being asked
Read with `git diff --stat 7e0cc7f HEAD` and `git diff 7e0cc7f HEAD` (17 files, the whole exercise 3 feature).
- package.json: changed "bugs.url" from the issues page to the repository's .git address. Removed: I set it back to .../issues.
- src/data/eventRepository.js: kept findAllEventsWithSignUps, which nothing calls any more, and gave it a client parameter. Removed the function.
- src/data/signUpsRepository.js: imported pool without using it. Removed the import.
- src/services/eventService.js: getUpcomingEvents filters out past events in JavaScript, although the SQL query already does (WHERE e.event_date > NOW()). Kept: harmless, and the rule is still in one layer.
- src/views/events.html: rewrote the Sign out handler with createElement instead of innerHTML and removed escapeHtml, which nothing used any more. Kept: same behaviour and safer.
- test/eventService.test.js: one test without an AC id (getUpcomingEvents returns mySignUpId). Kept: it proves the data the Cancel button needs.
- test/helpers.js: imports the whole app from src/app.js. Kept: the API tests need it.
- Dependencies: none added; package.json changed only in the test and migrate scripts and in bugs.url.


## 2026-12-01 · Slice 3: accounts (register, Google sign-in, linking)
- Goal: Registration with a password, sign-in with Google and linking by a verified e-mail: AC-10, AC-18, AC-19 and AC-27 to AC-29.
- Delegated: The plan, then one step at a time.
- Autonomy: As in exercise 3: one step, then stop; every file and command with "Allow once"; never npm start or git.
- Checkpoints: Plan review before any code; read every file before allowing it; npm test with fail 0 and git diff --staged before every commit.
- Went wrong: The first plan put the register page in src/views/ (pages behind sign-in), let the route call Google itself so no API test could fake it, did not say that registration signs the person in or which status codes it answers, and left the required name column open; the second plan let the service regenerate the session and would have removed the default export of app.js that the existing tests use. Every correction is listed under "Changed during review".
- Changed by hand: Created the Google Cloud project club-events, the OAuth consent screen (Testing, with me as the test user) and a web client with two redirect URIs (the codespace address and localhost); added GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and PUBLIC_BASE_URL as Codespaces secrets; wrote AC-27 to AC-29 and the new Linking line in SPEC.md.

### The plan (after review)
1. **Migration, error classes, repository** (no tests): `migrations/004_accounts_google.sql` adds `users.google_id` (unique, may be null) and lets `password_hash` be null; error classes InvalidEmail, WeakPassword, EmailAlreadyExists, InvalidState, UnverifiedEmailTaken, GoogleAuthError; `userRepository.js` reads and writes `google_id`.
2. **Registration**: tests first (AC-27 in `test/authService.test.js`, AC-18 in `test/api.test.js`); `registerUser` in `authService.js` checks the e-mail, a password of at least 8 characters and a free e-mail, and takes the name from the part before @ when none is given; `POST /api/auth/register` signs the person in with session.regenerate and answers 201, 422 or 409; `public/register.html` served by `GET /register`, linked from `/login`.
3. **Google linking rule**: tests first with a fake Google client (AC-10, AC-29, a password sign-in to a Google-only account answers 401); `src/services/googleClient.js` (URL, code exchange, profile, with the built-in fetch); `signInWithGoogle(code, googleClient)` returns the user and never touches the session.
4. **Google routes**: tests first (AC-28: a wrong state redirects to `/login?error=state`); `createApp({ googleClient } = {})` in `src/app.js`, with a default export that uses the real client; `GET /api/auth/google` and `GET /api/auth/google/callback` check the state, call the service, regenerate the session and redirect.
5. **UI**: tests first for AC-19 and the whole AC-10 story; "Sign in with Google" on `/login` and `/register`; `/login` turns `?error=` codes into the sentences from SPEC.md.

Dependencies added: none.

Changed during review: the register page moved from src/views/ to public/, because it needs no sign-in; the whole Google sign-in became one service function with the Google client passed in, and createApp({ googleClient }) lets the API tests use a fake, so no test touches the network; registration signs the person in and answers 201, 422 or 409; the name comes from the e-mail or the Google profile; callback errors redirect with a code, never with message text; the AC-10 test was spelled out; no tests for the migration or the UI; the service never touches the session; app.js keeps its default export so the existing tests keep working.

## 2026-12-01 · Slice 3: steps 1 and 2 (migration, registration)
- Goal: Migration 004, error classes and the user repository; then registration with a password, tests first.
- Delegated: The files of each step, one at a time (gemini-3.5-flash-lite, same session as the plan).
- Autonomy: As in exercise 3.
- Checkpoints: Read every file before allowing it; grep for Cyrillic and node --check after each write; the 4 registration tests failed before registerUser existed (not a function, 404); 26 of 26 passed after; registered in the browser and signed in again with a capital letter; commits for step 1 and step 2.
- Went wrong: The write prompt for userRepository.js contained "result.rows[0]жий;", which was not in the file it showed me, so I refused it and asked again. The short-password tests used 5 characters instead of 7. Registration lowercased the e-mail, but sign-in did not, so "Maria@Gmail.com" could not sign in after registering. At the end of the session Gemini hit the free-tier limit of 250 000 input tokens per minute, because the long session resent its whole history with every request; the step 3 test file it produced could not be written ("malformed function call").
- Changed by hand: The short password in both AC-27 tests became 'Pass123' (7 characters, one below the limit); authenticateUser now trims and lowercases the e-mail; I pasted the reviewed step 3 test file into test/authService.test.js myself.

## 2026-12-01 · Slice 3: steps 3 to 5 (Google rule, Google routes, tests)
- Goal: signInWithGoogle and the Google client; then the Google routes with the state check; then the AC-19 and AC-29 API tests.
- Delegated: A new, short session (mostly gemini-3-flash-preview): the code of step 3 against my test file, the step 4 tests and routes, the step 5 tests.
- Autonomy: As in exercise 3.
- Checkpoints: The 5 Google tests failed before signInWithGoogle existed and passed after it; with "if (profile.emailVerified)" changed to "if (true)" by hand, AC-29 failed; the 2 step 4 tests failed on the missing createApp before the routes existed (committed failing) and passed after; 35 of 35 after step 5; read app.js and authRoutes.js with cat, because most of both writes were hidden.
- Went wrong: My git restore after the bite check also removed the uncommitted signInWithGoogle, because git restore returns to the last commit; I pasted it back and now commit before every bite check. The agent first imported createApp as a default import (refused). Its first app.js used nodePath, which does not exist, and it fixed that in a second write. Gemini switched models on its own and finally looped between gemini-3.1-pro-preview-customtools and gemini-3-flash-preview (51 failed requests) until I stopped it. The AC-19 and AC-29 API tests passed at once, because the routes already existed from step 4.
- Changed by hand: Restored signInWithGoogle after the git restore.

## 2026-12-01 · Slice 3: step 5 UI and the real Google sign-in
- Goal: The "Sign in with Google" button on /login and /register and the ?error= messages on /login.
- Delegated: Only the two HTML files (a new session, gemini-3.5-flash-lite).
- Autonomy: As in exercise 3.
- Checkpoints: Read the whole diff with git --no-pager diff; signed in with my real Google account in the browser: Google asked only for name, picture and e-mail, and a new account without a password was created (AC-19). Then I deleted that row in Neon, registered with the same Gmail and a password, signed in with Google and landed in the same account: one row with both a password and a google_id, and the name from the registration (AC-10).
- Went wrong: Nothing in this session.
- Changed by hand: Nothing.

## 2026-12-01 · Slice 4: organizer creates and edits events, sees sign-ups
- Goal: AC-6 to AC-9 and the refusals AC-30 to AC-35; later AC-36.
- Delegated: The plan, then one step at a time.
- Autonomy: As in exercise 3: one step, then stop; every file and command with "Allow once"; never npm start or git.
- Checkpoints: Plan review before any code; read every file before allowing it; grep for Cyrillic and node --check after each write; npm test before every commit.
- Went wrong: Before the plan I found that the database never linked an organizer to a club (only `users.role`), so the rule "organizer of that club" could not be checked. The plan validated the input before checking rights, so a member sending bad data would have got 422 instead of 403.
- Changed by hand: Wrote AC-30 to AC-35 and the club_organizers Constraints line in SPEC.md before the plan; decided that lowering the places below the sign-ups and editing a past event both answer 409.

### The plan (after review)
1. **Tests first**: service tests in `test/organizerService.test.js`, API tests at the end of `test/api.test.js`, a `makeOrganizer` test helper.
2. **Migration 005**: `club_organizers(club_id, user_id)`, both NOT NULL with foreign keys, primary key on the pair.
3. **Seed**: link organizer@example.com to Coding Club, safe to run twice.
4. **Data**: `clubRepository.isOrganizerOfClub`, `insertEvent`, `updateEventById`, `findSignUpNamesForEvent`.
5. **Service**: `createEvent`, `updateEvent`, `listSignUpsForEvent`; errors InvalidEventInput (422), NotClubOrganizer (403), CapacityBelowSignUps (409).
6. **Routes**: `POST /api/events`, `PUT /api/events/:id`, `GET /api/events/:id/sign-ups`.

Dependencies added: none.

Changed during review: rights are checked before the input (create: clubId format, rights, input; update: exists, rights, input, past date, places below sign-ups); `clubId` is required in the POST body (missing or not a number → 422, a club the user does not organize or that does not exist → 403); `updateEvent` locks the event row and counts the sign-ups after the lock, so lowering the places cannot race with a sign-up.

## 2026-12-01 · Slice 4: tests, step A (service) and step B (routes)
- Goal: The failing tests, then the service and data code, then the routes.
- Delegated: Migration 005, the test helper, the API tests, the service and data files, the routes (gemini-3.5-flash-lite, three sessions).
- Autonomy: As in exercise 3.
- Checkpoints: Red before green: 35 old tests passed while the new ones failed (the service file on a missing export, the 10 API tests with 404; AC-32 failed on Express's HTML 404 page, which proves that checking `data.error` matters). 47 of 57 after step A, 57 of 57 after step B. Bite check: with the NotClubOrganizer check in updateEvent commented out, exactly the two AC-31 tests failed (the API answered 200 instead of 403); then git restore. Commits 568dc88 and after.
- Went wrong: The agent's first test/organizerService.test.js hit "malformed function call" twice, and the version it wrote was wrong: AC-33 set the places to 0, which is invalid input and gives 422 before the 409 can happen; AC-32 and AC-34 were missing; nothing checked that the events table stayed unchanged. It also wrote API tests before I asked for them. Its later API tests had a test name with '' inside a single-quoted string, which would have broken the whole file, and AC-34 sent a past date, which by our order answers 422, not 409. Gemini hit the free-tier per-minute limits (250 000 input tokens, and 15 requests) several times, because it read the same files again and again.
- Changed by hand: Replaced test/organizerService.test.js with a reviewed file; reverted the early API tests with git restore; fixed the AC-30 test name and the AC-34 date.

## 2026-12-01 · Slice 4: seed, event details API and the pages
- Goal: The seed link, two read APIs the pages need (event details with canManage, my clubs), the event page and the new/edit form.
- Delegated: The seed change; the step C tests and code; the event page; the form and the New event button (gemini-3.5-flash-lite, four sessions).
- Autonomy: As in exercise 3.
- Checkpoints: The seed applied migration 005 to the real database and I checked the new club_organizers row in Neon. Step C: 2 API tests failed with 404 and the service file on a missing export before the code; 63 of 63 after. In the browser as Alice (organizer) and Bob (member): Alice created "Test meetup", changed its place, saw "Bob Member" under "Who is coming" and "49 of 50 places free"; Bob saw no Edit, no list and no New event, and /events/new told him only an organizer can create events; /events/999999 showed "This event does not exist".
- Went wrong: In the step C tests the getEvent test only checked that the counts were numbers, the API tests used e-mails with capital letters (sign-in lowercases them, so the tests would have failed for the wrong reason), and one createEvent call had no options. In getEvent the agent wrote a fallback that could never run and used a misspelt column name.
- Changed by hand: Added a sign-up and the exact values (1 signed up, 9 free) to the getEvent test; lowercased the e-mails; added the createEvent options; replaced the fallback line with `const signUpCount = row.sign_up_count;`.

## 2026-12-02 · AC-36: an organizer cannot sign up for their own club's events
- Goal: AC-36, decided after seeing Alice's Sign up button on her own events.
- Delegated: The tests, then the code (gemini-3.5-flash-lite).
- Autonomy: As in exercise 3.
- Checkpoints: 2 tests failed first (the service test for org1, and the API answered 201 instead of 403); the test for an organizer of another club passed at once, as it should, because it guards that the new rule does not block other clubs. 66 of 66 after the code. In the browser Alice's Sign up on a Coding Club event showed "You organize this event".
- Went wrong: Gemini hit the per-minute limit twice and read more files than the prompt allowed.
- Changed by hand: Wrote AC-36, the Constraints line and the new UI line in SPEC.md.

## What the agent did without being asked (slice 4)
- migrations/005_club_organizers.sql: added a created_at column. Kept: harmless.
- test/api.test.js: two AC-9 tests start their own server instead of using the shared one. Kept: they work and close it in finally.
- src/services/eventService.js: listSignUpsForEvent locks the event row although it only reads; getEvent never shows fewer than 0 free places. Kept: harmless.
- src/views/events.html: the event titles became links with the text colour and no underline, so they do not look like links. Kept for now; to fix in the exercise 4 UI pass.
- src/data/: the new functions take the client as the last parameter with pool as the default, while the older ones take it first. Kept; noted as an inconsistency (my own instruction).
- Dependencies: none added.

## 2026-12-02 · The model feature (AC-12): Suggest description
- Goal: The "Suggest description" button: describe.js with a timeout and a fallback, tested with fake clients; organizer-only.
- Delegated: The tests, then describe.js, the service function, the route and the button (gemini-3.5-flash-lite, two sessions).
- Autonomy: As in exercise 3; the API key was created and stored by me as a Codespaces secret, never shown to the agent.
- Checkpoints: Red before green: describe.test.js failed on the missing module, organizerService.test.js on the missing export, the AC-12 API test with 404; 75 of 75 after. node checks/ex3.mjs: all five model checks pass. By hand with the real key: a description appeared; with `GEMINI_API_KEY=` empty: the fallback note, and my own text stayed in the field.
- Went wrong: In the tests the agent restored the key with `process.env.GEMINI_API_KEY = oldKey`, which turns a missing key into the string "undefined"; its "never answers" fake waited 5 seconds with a timer that kept the test file running. It then tried to append tests through the shell with a heredoc, which would have turned `$1` in the SQL into nothing. The first prompt in describe.js copied my instruction word for word ("…then the lines Title, Date, Place, Notes"). In the real test the answer used Markdown and said 9:08 for 11:08, because the date was sent in UTC.
- Changed by hand: Had the agent restore the key with delete when it was missing and use a promise that never resolves; refused the shell heredoc and had it use the edit tool; had the prompt rewritten to "…in plain text without Markdown. Reply with the description only."; the button now sends the date with toLocaleString. Wrote the model section of SPEC.md (model, reason, what leaves the app, organizer-only).

## 2026-12-04 · MCP: a token per user (migration 006, service, script)
- Goal: The MCP server must act as one real user, so the same rights apply as on the site.
- Delegated: The tests first (test/mcpToken.test.js), then migration 006 (`mcp_tokens` with the token hash and the user), mcpTokenService (createMcpToken, findUserByMcpToken), the data file, the UserNotFound error and the `npm run mcp:token` script (gemini-3.5-flash-lite).
- Autonomy: As in exercise 3.
- Checkpoints: The 4 token tests failed before the code and passed after it; 79 of 79; commit 8c3e265.
- Went wrong: The agent's first test only checked that some value was stored, not that it was the hash of the token. Its package.json edit set off Gemini's general warning about changing a build file.
- Changed by hand: Had the agent make the test check that the stored value equals sha256(token); checked that the package.json diff is only the one "mcp:token" line. Wrote the "Who is calling" line in SPEC.md (commit b89f7c9).

## 2026-12-04 · MCP: server.js calls the real services
- Goal: Three tools (list_upcoming_events, get_event, list_event_sign_ups) through the same service functions as the HTTP API.
- Delegated: mcp-server/server.js (same session as the token).
- Autonomy: As in exercise 3.
- Checkpoints: Read the whole file before allowing it; the MCP check 12 of 12; node checks/ex3.mjs.
- Went wrong: The first version treated getEvent's answer `{ event, canManage }` as the event itself, guessed field names with `??` chains, and quit as soon as stdin closed, before the pending tool calls had answered. Then ex3 reported "MCP server writes its own queries": the check reads every .js file with "mcp" in its path, so src/data/mcpTokenRepository.js (SQL) counted as part of the server.
- Changed by hand: All three server faults were fixed through the agent after my review. I renamed the SQL file to src/data/tokenRepository.js (git mv and sed for the import); ex3 then 17 of 18, only the slice 1 tests missing. Commit d4cc436.

## 2026-12-04 · MCP: live check and the date fix
- Goal: Try the tools for real, as Alice and as Bob.
- Delegated: Only the date fix in server.js (a new short session, gemini-3.5-flash-lite).
- Autonomy: As in exercise 3; the token lived only in the shell (`export MCP_TOKEN=…`), never in a file, in the chat or in the agent.
- Checkpoints: With Alice's token: the events list, get_event 9 → "1 of 50 places taken", list_event_sign_ups 9 → "Bob Member". With Bob's token: "Only an organizer of this club can do that". With no token: "Not signed in".
- Went wrong: The token script first failed with "relation mcp_tokens does not exist", because migration 006 had reached only the test database. The list showed "undefined" for every date, because getUpcomingEvents returns `date`, not `event_date`.
- Changed by hand: Ran npm run migrate on the real database. The agent changed both tools to `new Date(e.date).toISOString()` (+2 −2).

## 2026-12-04 · Slice 1 tests (AC-1, AC-13 to AC-17)
- Goal: Tests for the slice 1 criteria, which were built in exercise 2 without tests.
- Delegated: test/slice1.test.js (a new session, gemini-3.5-flash-lite).
- Autonomy: As in exercise 3.
- Checkpoints: Read the file before allowing it; AC-1 inserts events out of date order and checks that they come back sorted. All six passed at once, because the code already existed; 85 of 85; commit 6f90038. Bite check: with `ON CONFLICT (name) DO NOTHING` removed from the seed, only AC-17 failed (duplicate key clubs_name_key); then git restore. node checks/ex3.mjs: 18 of 18.
- Went wrong: Nothing in this session.
- Changed by hand: The bite check and the restore.
## 2026-12-04 · Exercise 4: required settings and .env.example
- Goal: The server refuses to start without DATABASE_URL and SESSION_SECRET; Google is optional; .env.example says where every value comes from.
- Delegated: src/checkEnv.js, the Google "not available" path, .env.example (gemini-3.5-flash-lite).
- Checkpoints: Tests first; 87 of 87; ex2 32 of 32; staged files checked (no .env).
- Went wrong: The agent wanted Google and PUBLIC_BASE_URL to be required; it first put the check after the migrations (too late: imports run first and express-session already warned); a new test hung instead of failing, because an async error in an Express 4 route leaves the request without an answer; it went on to the code without waiting after the red run; the first .env.example did not say where values come from.
- Changed by hand: Refused the required Google settings; moved the check into its own file imported first; added AbortSignal.timeout(5000) to the test; asked for the sources in .env.example.

## 2026-12-04 · Exercise 4: secret search
- Goal: Make sure no real secret is in the repository or its history.
- Delegated: A search over tracked files and the whole git history.
- Checkpoints: My own grep over the same files.
- Went wrong: The agent reported "only template placeholders" and missed the seed password Password123! and the CI dummy secret (both harmless, but the report was not complete).
- Changed by hand: Nothing in code; the demo password later moved to the development seed only (AC-49).

## 2026-12-04 · Exercise 4: /health, 404, error handler
- Goal: /health asks the database (503 when it is down), unknown paths answer JSON 404, errors answer 500 without a stack trace.
- Delegated: test/healthAndErrors.test.js, then the code (two sessions).
- Checkpoints: 5 tests red, then 92 of 92.
- Went wrong: An old /health from the template answered ok without asking the database; the agent's first 200 test used a fake ping; its first error handler sent err.message to the user for 4xx; its first /google change turned a session-save error into a JSON 500 page.
- Changed by hand: Real ping in the 200 test, closePool in the file, a fixed sentence for 4xx, the redirect kept for the session error.

## 2026-12-05 · Exercise 4: request log, Dockerfile, graceful shutdown, secure cookie
- Goal: A container that runs as in production; no request bodies in the log; clean stop on SIGTERM; Secure cookie behind Render.
- Delegated: The 4xx log fix, Dockerfile and .dockerignore; then tests and code for shutdown and the cookie (two sessions).
- Checkpoints: docker build and run with -e variables (no .env), /health and login with curl; Ctrl+C printed "Received SIGINT…"; tests red then 95 of 95.
- Went wrong: The error handler logged the whole body-parser error with the raw body (a password could reach the log); the agent first kept err.message. Its Dockerfile lacked NODE_ENV and USER node. The first build ran before .dockerignore existed (4.24 MB context). It wanted to test the cookie by setting NODE_ENV=production in a test, which would have used the real database; its shutdown test counted start-up time inside the 10 s.
- Changed by hand: Log only "Request error <status> <type>"; asked for NODE_ENV/USER; rebuilt (3.62 kB); a secureCookies option instead of NODE_ENV; a negative cookie test; separate start-up and shutdown limits.

## 2026-12-13 · Exercise 4: production seed and the database connect timeout
- Goal: No accounts with known passwords in production, ORGANIZER_EMAIL, events 30/45/60 days ahead.
- Delegated: test/seed.test.js, seed.js, db.js.
- Checkpoints: Seed tests red, then 99 of 99, run by me.
- Went wrong: The agent's test stored a capitalised e-mail (the app stores lower case). Red runs were chaotic: I ran npm test at the same time as the agent (two runs share one test database), then whole files failed with ETIMEDOUT; the agent blamed a local PostgreSQL and wanted pg_isready. The real cause was Node 22 giving IPv6/IPv4 only 250 ms each when connecting to Neon.
- Changed by hand: Fixed the test e-mail; net.setDefaultAutoSelectFamilyAttemptTimeout(2000) in db.js; told the agent not to run tests. Lesson: never run tests twice at once.

## 2026-12-13 · Exercise 4: deploy to Render
- Goal: Live site on Render with its own database.
- Delegated: Nothing (dashboard work by me).
- Checkpoints: clubevents_prod created in Neon; Render Docker service; curl /health 200; log showed migrations 001–006, no demo users, 4 events; Google redirect URI and keys added; Google sign-in worked live.
- Went wrong: The response carried x-powered-by: Express (fixed later the same day).
- Changed by hand: All of it.

## 2026-12-13 · Exercise 4: coverage gates and CI blocking a deploy
- Goal: 100% coverage on the services, 80% on src, enforced in CI; Render deploys only after CI passes.
- Delegated: ci.yml, the coverage script, tests for the uncovered lines (four sessions).
- Checkpoints: CI #45 coverage red at 85.76% (the gate works); services 100/100/100 after the tests; a test.skip on the only test of a line made CI #50 red; a broken assertion (8bceca3) made CI #52 red and Render kept the previous version; revert → CI #53 green → deploy.
- Went wrong: CI had been red since 5 December without anyone noticing, because Render deployed on every push. The agent's first coverage script lacked NODE_ENV=test and --test-concurrency=1 (it would have truncated the real database). Its reachability analysis quoted wrong lines and proposed deleting getUserById, which /api/auth/me uses. The first test.skip stayed green, because other tests covered the same line (coverage is not checking).
- Changed by hand: The script flags; grep to prove getUserById is used; picked a test that is the only one reaching its line for the skip demo; Render Auto-Deploy set to "After CI Checks Pass".

## 2026-12-13 · Exercise 4: hide x-powered-by
- Goal: Responses do not name the server technology.
- Delegated: A red test, then app.disable('x-powered-by').
- Checkpoints: Red ('Express'), then green; live curl -sI shows no x-powered-by.
- Went wrong: The agent's plan text said "verify header is present" while the code checked it was absent (wording only).
- Changed by hand: Nothing.

## 2026-12-14 · Exercise 4: dates, organizer label and design tokens
- Goal: Dates without seconds; no Sign up on events I organize; one set of colours and sizes for all pages.
- Delegated: format.js (tests first), isOrganizer in GET /api/events (tests first), tokens.css and base.css, then all five pages (about ten sessions).
- Checkpoints: Red before green each time; grep for hex colours and non-ASCII characters after every page; browser checks in light mode, at 380 px and with Tab.
- Went wrong: The agent's date test used includes(':00:00') and the machine's time zone; it planned one query per event for isOrganizer (N+1); it claimed "You organize this event" already existed on the event page (it did not, and I copied the claim into a prompt unchecked). Its first colours were below 4.5:1 (#007bff, #6c757d on #f8f9fa), it switched the focus outline off and removed link underlines. It missed seven hex colours inside the page JavaScript. Its chat text twice ended in stray Hebrew/Arabic characters (the files were clean). Free-tier limits (250k input tokens per minute, "Incomplete JSON segment") stopped several sessions.
- Changed by hand: Exact date text with timeZone 'UTC'; one EXISTS in SQL; my own contrast values (#0056b3, #5c636a, #842029) and a 3px :focus-visible outline; grep for the hex colours; new sessions per step.

## 2026-12-14 · Exercise 4: modern look and dark mode
- Goal: A calmer, more modern design and a light/dark switch that remembers the choice.
- Delegated: The refresh in three steps, the theme toggle (tests first for currentTheme/nextTheme), dark tokens.
- Checkpoints: theme.test.js red (module missing) then 6 of 6; browser in both themes; choice kept after reload.
- Went wrong: One session produced nothing (repeated "Incomplete JSON segment"); another ran git status and printed files instead of diffs. The agent deleted .state-message (needed for loading and empty states) and rewrote the sign-ups code with fields the API does not return — both rejected. Its theme test names had quotes inside quotes (syntax error). A chip class order bug: .chip after .chip-success overrode the green.
- Changed by hand: Rejected the two diffs and had them redone; only 'chip-success' as class; double-quoted test names; dark header colour changed when it blended into the page.

## 2026-12-14 · Exercise 4: administrator (AC-37 to AC-42)
- Goal: An administrator creates clubs and adds or removes organizers by e-mail.
- Delegated: SPEC, tests, adminService, routes, /admin page (two long sessions, then a polish session on 15 December).
- Checkpoints: Red for the right reason each time (missing module; 'member' !== 'admin'; 404 for routes, and 'NotFound' !== 'UserNotFound' proved the error name matters); coverage gate caught the rethrow lines, tests added; 152 of 152 after the polish.
- Went wrong: The first adminService accepted both a string and an object for createClub (a dead branch for the 100% gate); the next version dropped the admin helper and checked ids before the admin check (a non-admin would get 404 instead of 403). The agent wrote one test for six criteria, skipped the rethrow tests the first time and asked to run npm test several times. I allowed the first test version by accident and corrected it.
- Changed by hand: grep for the real calls in the test; verifyAdmin first, then ids; six separate API tests; I deleted my own live admin account by mistake while the SQL editor was on the wrong database, and re-registered.

## 2026-12-15 · Exercise 4: My sign-ups, club description, delete an event (AC-43 to AC-45)
- Goal: The remaining items from my topic form.
- Delegated: SPEC, tests, code and UI for each (three sessions).
- Checkpoints: Red commits before each feature; npm test 157, 162, 167; browser checks; CI.
- Went wrong: The agent skipped the SPEC/test step and went straight to filter.js; it rewrote events.html with WriteFile (+186 −123); it put a new SPEC heading at the top and its "fix" would have deleted the Slice 1 heading (I allowed the first by accident, then git restore). It split AC-45 over five lines, which made the CI spec job red and blocked the deploy.
- Changed by hand: Rejected the early code; grep after the rewrite to prove nothing was lost; git restore SPEC.md and two exact edits; AC-45 back on one line (CI green).

## 2026-12-15 · Exercise 4: club membership with a join code (AC-46 to AC-48)
- Goal: Members join a club with its code; only members sign up; join codes stay private.
- Delegated: On a branch "membership": migration 008, tests, services, routes, the join box, "My clubs" filter and club names on cards (three sessions).
- Checkpoints: Only the new tests red; every old test fixed only by adding makeMember (checked diff by diff, no assert changed); coverage 100% after three more tests; browser checks with four accounts; fast-forward merge, CI #67 green.
- Went wrong: The agent tried to import getEvent a second time; the first layout kept the side panel hidden forever and used !important twice because of an inline style.
- Changed by hand: Rejected the duplicate import; asked for the organizer-of-another-club test; removed !important.

## 2026-12-15 · Exercise 4: header, admin page and visual hierarchy
- Goal: The same header on every page, calmer dark mode, a richer event page, clearer cards.
- Delegated: nav.js, tokens for the dark header and panel, event.html, card hierarchy (three sessions).
- Checkpoints: npm test 182 of 182 each time; my own contrast calculation (muted 4.85:1 and 5.71:1 in dark mode).
- Went wrong: rgba() literals and links under 44 px; the admin and clubs logic copied into every page; a generic "Event Details" h1; lost 401 → /login on /admin; JavaScript setting display 'inline-block' over inline-flex; a secondary button with a faint border and invisible hover; max-width moved onto a shared class; one events.html edit left the old lines after the new block and broke the if/else.
- Changed by hand: All rejected and redone; shared nav.js; checked that no test asserts the "Cancel" text.

## 2026-12-15 · Exercise 4: development demo data and editing a club (AC-49, AC-50)
- Goal: Realistic data in development only; the administrator edits a club's name and description.
- Delegated: Seed changes and tests; adminService.updateClub, PATCH route and the edit form (two sessions).
- Checkpoints: AC-49 red then 185 of 185; AC-50 red then 205 of 205; browser: edit, duplicate name, focus back to Edit.
- Went wrong: The first seed plan used a global COUNT(*) guard (it would never insert in development) and changed AC-17's numbers; it changed the production event dates and used local time; the expected count was wrong. For AC-50 the rethrow test mocked every query (it would fail before reaching the UPDATE); the first updateClub wiped the description when none was sent; the first form had unlinked labels, no focus handling and inline styles. The three extra AC-50 tests went into the feat commit instead of a red commit.
- Changed by hand: Per-event idempotency; setUTCHours; production seed untouched; mock only "UPDATE clubs"; keep the current description; labels linked by id. I note the missing red commit here honestly.

## 2026-12-15 · Exercise 4: UI checklist — model label, layout shift, headings, tokens, 44 px
- Goal: Make every item in docs/UI.md true and prove it.
- Delegated: Five short sessions: the model note and the Add organizer row; reserving space (CLS); the 44 px header row; heading order, tokens and inline styles; 44 px buttons.
- Checkpoints: Lighthouse on the live /events: 97/98 with CLS 0.111 at first, 100/100 with CLS 0.028 at the end; a PerformanceObserver and getBoundingClientRect in the Console to measure instead of guessing; grep shows no hand-typed sizes left; npm test 205 of 205 after each step; keyboard-only walkthrough on the live site.
- Went wrong: The model's text had no label. The agent's first plan hid the aria-live note with display: none (not announced); copied the same aria-describedby code four times and removed an existing line; proposed align-items: center (it would centre the button on label + input); guessed line heights and said an empty DIV had height (it was 0 px, the 4 px came from a margin). For CLS it proposed min-heights that would not fix the culprit while its own analysis named the filter row; it then tried to run npm test before showing diffs. In the clean-up it forgot the font size when h3 became h2, replaced the JavaScript-toggled display: none with classes (nav.js clears style.display, so New event and Admin would never show again), fell into a specificity trap (.event-detail h2 beat .section-heading) and mapped 1.5rem to the 2rem token.
- Changed by hand: Measured every layout problem in DevTools before asking for a fix; rejected each of the faults above with the reason; moved the error message out of the input group; kept the JavaScript-toggled inline styles.

## 2026-12-16 · Exercise 5: fixing my partner's findings (R9, R7, R4, R11, R5, R8)
- Goal: Fix the points from Ani's review that were real, each with a failing test committed before its fix.
- Delegated: Eleven short Gemini sessions, a new one for every test and every fix, each limited to named files (R9 test and fix were one session).
- Checkpoints: Every test was red for the stated reason before its commit (R9: null instead of SAMEORIGIN; R7: 401 !== 429; R4: 200 !== 429; R11 and R5: missing expected rejection; R8: unknown 9.0 ms vs known 95.4 ms). git diff --stat before every fix commit showed no test file. CI red after each test commit and green after each fix. npm test 211 of 211, services coverage 100%. On the live site curl -sI showed the new headers.
- Went wrong: Little from the agent this time, because each prompt named the files and the exact change. Twice it printed the diff as text and waited instead of asking "Apply this change?" (that was what I asked for). My own R11 prompt named src/views/register.html, but the page is in public/; the agent found the right file. I forgot /stats before quitting the R9 session, so its row in USAGE is n/a. The R4 limiter sits at module level in eventRoutes.js, so all apps created in one test process share its counter; it is keyed by user id, so the tests are not affected, but I note it.
- Changed by hand: Ran npm install helmet and npm install express-rate-limit myself. Chose the keys: per address for sign-in (no user yet), per user for the model (a signed-in organizer). Put the R5 length check after the organizer check, so a member still gets NotClubOrganizer (AC-8). Declined every attempt by the agent to run npm test.

## 2026-12-16 · Exercise 5: reviewing my partner's project (two passes)
- Goal: An independent review of Ani's project (commit 21ac5a3) with two agent passes and my own checks.
- Delegated: Two read-only Gemini sessions in a review codespace, the folder left untrusted: Pass A on authorization, the MCP server and secrets; Pass B on the model feature, UI, layers and tests.
- Checkpoints: Every finding checked against the code and, where possible, with curl on the local Docker copy (two organizers, a member's MCP token, twelve wrong sign-ins, response headers). Nothing run against her live site.
- Went wrong: Gemini first used the placeholder key from her .env and failed with "API key not valid". Her .env points the database at localhost, so the first container answered 500 until I passed DATABASE_URL for the review database. Pass A gave 3 findings, 1 real; Pass B gave none and called the dates readable. Neither found the five missing protections (R2–R6).
- Changed by hand: I used my own API key, entered only in the shell's memory in the review codespace (not in any file), and delete the codespace after the review. I wrote the verdicts, the precision and the "what no agent found" section myself, and told Ani about R1 privately.

## 2026-12-17 · Session timeout (AC-51)
- Goal: A signed-in session ends after 2 hours without any request, and every request moves that time forward (the teacher asked about session timeouts).
- Delegated: Two Gemini sessions: AC-51 in SPEC.md with its Traceability row and test/sessionTimeout.test.js; then the fix in src/app.js only.
- Checkpoints: npm test 211 of 212 with AC-51 red for the right reason ("Expected Expires in set-cookie"); test commit dbdde7c, CI red; fix commit b9fc24f; npm test 212 of 212, MCP check 12 of 12, services coverage 100%, src 96.82%; git diff --stat showed only src/app.js; CI #97 green.
- Went wrong: The first SPEC diff repeated the AC-51 line. The first test counted every row in the session table (rows from other tests would break it) and sent the whole Set-Cookie header back as the Cookie header. The fix session ran on gemini-3.5-flash-lite.
- Changed by hand: Rejected both and asked for DELETE FROM session at the start of the test and only the name=value part of the cookie. Chose 2 hours with rolling: true myself, so an active user is never signed out in the middle of work. In the same push I replaced docs/ui/admin.png with a copy where the e-mails and join codes are blurred.

