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