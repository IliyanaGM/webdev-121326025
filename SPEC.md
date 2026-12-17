# Club Events

<!-- Exercise 2. Write the non-goals first. Every acceptance criterion must be checkable in under a minute.
     Keep these headings exactly as they are: the self-checks look for them by name.
     The full target is on the course site under Resources → The course project. -->

## Project option
<!-- One line: lab booking, study groups, club events, or the own project the lecturer approved. -->
Club events.

## Goals
- A visitor creates an account with an e-mail and password or with Google; a member signs in, browses upcoming events and signs up for or cancels a place.
- An organizer creates and edits events for their club, sets a limit on places and sees who has signed up.
- An event never has more sign-ups than places, even when two members sign up for the last place at the same time.
- An administrator creates clubs and decides which members are the organizers of each club.

## Non-goals
- No waiting list: when an event is full, sign-up is closed and nobody is queued for a freed place.
- No email confirmations or reminders: members see their sign-ups on the site.
- No recurring events: each event is created on its own, with one date and time.
- No comments, chat or messages between members.

## Constraints
- Node with Express, PostgreSQL, plain HTML, CSS and JavaScript in the UI.
- Passwords are stored only as a bcrypt hash, never as readable text.
- Secrets (database URL, session secret, API keys, OAuth client secret) live only in Codespaces secrets, never in a committed file.
- Only an organizer of a club can create, edit or see the sign-up list of that club's events.
- A user is an organizer of a club when the table `club_organizers` holds a row for that club and that user.
- The `role` column in `users` grants rights only for the value `admin`: an administrator creates clubs and adds or removes organizers. Rights over events still come only from `club_organizers`.
- An administrator is the account whose e-mail is in `ADMIN_EMAIL`; the app gives it `role = 'admin'` at start.
- An organizer of a club cannot sign up for that club's events; they can sign up for other clubs' events like any member.

## The model feature
- Model: `gemini-3.5-flash-lite` through the Gemini API, called from `src/services/describe.js` and nowhere else. Why: a short description is a small, simple text task; this is the cheapest and fastest model in Google's price list ($0.30 / $2.50 per 1M tokens) and it is on the free tier, so one suggestion costs a fraction of a cent.
- Input: the title, date, place and short notes the organizer types in the event form, and nothing about any member.
- What leaves the app: only those four fields, sent from the server to Google's Gemini API with the key from `GEMINI_API_KEY`; no names, e-mails or sign-ups, and the key never reaches the browser.
- Output: a suggested event description of up to 80 words, placed in the description field for the organizer to edit.
- Who may call it: only an organizer of the club the event belongs to (`POST /api/events/describe` answers `403` to anyone else), because every call costs money.
- When it fails: no key, a timeout after 10 seconds, a 429 or an empty answer leave the description field as it was, with the note "No suggestion right now, please write the description yourself". The reply only fills the description; title, date, place and places always come from the form, and nothing is saved until the organizer presses save.

## Auth
- Local: e-mail and password; the password is stored only as a bcrypt hash.
- Provider: Sign in with Google, the authorization-code flow, handled on the server.
- Linking: an account is matched on Google's account id. On a first Google sign-in, it is linked to an existing account with the same e-mail only if Google marks the e-mail as verified; if the e-mail is not verified and an account with it already exists, the sign-in is refused; if no account has that e-mail, a new account without a password is created.

## MCP tools
<!-- At least three tools your own MCP server exposes over this project's data.
     Each tool calls the same service functions the HTTP API calls, so the same rules apply.
     A description shorter than 20 characters is not a description. -->
| Tool | What it does | Who may call it |
| --- | --- | --- |
| list_upcoming_events | Lists the events whose date is in the future, with id, title, date, place and free places. Use it to find an event or answer "what is coming up". | Any signed-in member or organizer |
| get_event | Returns one event by its id, with its description, limit of places and number of sign-ups. Use it after you know the id, for the details of one event. | Any signed-in member or organizer |
| list_event_sign_ups | Lists the names of the members signed up for one event by its id. Use it only when an organizer asks who is coming. | Only an organizer of that event's club |

- Who is calling: the server reads `MCP_TOKEN` from the environment. The token belongs to one user: only its SHA-256 hash is stored in `mcp_tokens`, and `npm run mcp:token -- <e-mail>` creates a new one and shows it once. Every tool call runs as that user through the same service functions the HTTP API calls, so the same rules apply; with no token or an unknown token every project tool answers with an error.

## UI
<!-- Stack, and the three or more screens. The graded checklist lives in docs/UI.md. -->
- Plain HTML, CSS and JavaScript, served by Express; the pages call the REST API with `fetch`.
- Screens: sign in, with a link to create an account (`/login`); create an account with e-mail and password, or with Google (`/register`); upcoming events list (`/events`); event details, and the sign-up list for organizers (`/events/:id`); sign up and cancel stay on the list (`/events`); new and edit event form with the "Suggest description" button (`/events/new`, `/events/:id/edit`); administration (`/admin`): clubs with their organizers, a form for a new club, a form to add an organizer by e-mail, a remove button; only administrators see the page and the "Admin" link.
- The UI is in English and works on a phone-width screen.
- Every screen covers its loading, empty, error and loaded states.

## Architecture
<!-- Exercise 3. One request traced through every layer, naming the file for each one,
     plus one place where your own code does not match this layering. -->
One request, traced through every layer: a signed-in member presses "Sign up" on `/events`.

Server side
- Route: `src/routes/eventRoutes.js`, `POST /api/events/:id/sign-ups`. `requireAuth` (`src/middleware/requireAuth.js`) answers 401 before anything else when there is no session. The handler only reads `req.session.userId` and `req.params.id`, calls the service and answers 201 with `{ signUp }`; `handleError` in the same file turns the service's error classes into 404, 409 or 403.
- Service: `signUpForEvent(userId, eventId)` in `src/services/eventService.js` holds the rule and knows nothing about HTTP. In one transaction it locks the event, then refuses with `EventNotFound` (missing, or not a number), `EventInPast`, `AlreadySignedUp` or `EventFull` (all in `src/services/errors.js`), and only then inserts.
- Database: SQL lives only in `src/data/`. `withTransaction` in `src/data/db.js` gives the service one client between BEGIN and COMMIT; `findEventByIdForUpdate` in `src/data/eventRepository.js` locks the event row with `SELECT ... FOR UPDATE`; `findSignUp`, `countSignUpsForEvent` and `insertSignUp` in `src/data/signUpsRepository.js` read and write `sign_ups`. The count is a separate statement after the lock, so a second request for the last place sees the first one's row. `UNIQUE(event_id, user_id)` and migration 003 (`NOT NULL`) guard the table even if the code is wrong.
- Back to the client: JSON. Success is 201 with `{ signUp: { id, user_id, event_id, created_at } }`; a refusal is `{ error: <class name>, message }`.

Browser side
- REST call: the Sign up button's click handler in `src/views/events.html` sends `fetch('/api/events/:id/sign-ups', { method: 'POST' })`; Cancel sends `DELETE /api/sign-ups/:mySignUpId`.
- State: the page keeps no copy of the data. After a success it calls `loadEvents()`, which asks `GET /api/events` again; the server's answer (`freePlaces` and `mySignUpId` per event) is the state.
- View: `loadEvents()` draws one card per event with `textContent`: "Sign up", "No places left", or "You are signed up" with Cancel; an error's `message` appears inside that card.

Where the code does not match the layers
- The rule "only upcoming events, sorted by date" is in two layers: `findUpcomingEventsWithUserSignUps` in `src/data/eventRepository.js` filters with `WHERE e.event_date > NOW()` and sorts in SQL, and `getUpcomingEvents` in the service filters and sorts again. Left as it is for now: the SQL only keeps past events out of the query, while the service's filter is the rule and still holds if the query changes.

## Acceptance criteria
- [AC-1] A signed-in member who opens `/events` sees only events whose date is in the future, sorted by date, each with its free places.
- [AC-2] A member who presses "Sign up" on an event with free places sees "You are signed up", the free places drop by one, and one new row appears in `sign_ups`.
- [AC-3] A member who tries to sign up for an event with no free places sees "No places left", and no new row appears in `sign_ups`.
- [AC-4] A member who presses "Sign up" twice for the same event still has exactly one row in `sign_ups` for that event.
- [AC-5] A member who presses "Cancel" on their sign-up sees the button change back to "Sign up", and their row is gone from `sign_ups`.
- [AC-6] An organizer who fills in the new event form with a title, date, place and number of places sees the event in `/events`, and one new row appears in `events`.
- [AC-7] An organizer who changes the place of an event and saves sees the new place in `/events`, and the `events` row shows the new place.
- [AC-8] A member who sends `POST /api/events` gets `403`, and no new row appears in `events`.
- [AC-9] An organizer who opens one of their club's events sees the names of the signed-up members; a member who opens the same event does not see that list.
- [AC-10] A member who first registered with a password and later signs in with Google using the same verified e-mail lands in the same account and sees their earlier sign-ups.
- [AC-11] When two `curl` requests for the last free place of an event are sent together in one command, one gets `201` and the other gets `409`, and `sign_ups` holds one new row for that event.
- [AC-12] With `GEMINI_API_KEY` empty, an organizer who presses "Suggest description" sees "No suggestion right now, please write the description yourself", the description field keeps its text, and no row in `events` changes.
- [AC-18] A visitor who fills in `/register` with a new e-mail and a password lands on `/events`, and one new row appears in `users` with a bcrypt hash instead of the password; the same form with an e-mail that already exists shows "This e-mail already has an account", and no new row appears.
- [AC-19] A visitor without an account who presses "Sign in with Google" and signs in at Google lands on `/events`, and one new row appears in `users` with their Google account id and no password.

### Slice 1: sign-in and the upcoming events list
- [AC-13] A visitor who opens `/events` without signing in is redirected to `/login`.
- [AC-14] A visitor who signs in with a seeded e-mail and a wrong password sees "Wrong e-mail or password" and stays on `/login`.
- [AC-15] After signing in with a seeded account, `/events` shows the seeded future events with their title, date and free places, and does not show the seeded past event.
- [AC-16] After pressing "Sign out", opening `/events` again redirects to `/login`.
- [AC-17] Starting the app twice leaves one row in `clubs` and the seeded events only once in `events`.

### Slice 2: sign up for an event and cancel it
- [AC-20] A member who sends `POST /api/events/:id/sign-ups` for an event id that does not exist or is not a number gets `404`, and no new row appears in `sign_ups`.
- [AC-21] A member who tries to sign up for an event whose date has passed gets `409` with "This event has already taken place", and no new row appears in `sign_ups`.
- [AC-22] A member who signs up for an event they are already signed up for gets `409` with "You are already signed up", and `sign_ups` still holds one row for them and that event.
- [AC-23] A member or an organizer who sends `DELETE /api/sign-ups/:id` for another member's sign-up gets `403`, and that row stays in `sign_ups`.
- [AC-24] A visitor who is not signed in and sends `POST /api/events/:id/sign-ups` or `DELETE /api/sign-ups/:id` gets `401`, and nothing changes in `sign_ups`.
- [AC-25] A member who sends `DELETE /api/sign-ups/:id` for a sign-up id that does not exist gets `404`, and nothing changes in `sign_ups`.
- [AC-26] A member who tries to cancel their sign-up for an event whose date has passed gets `409` with "This event has already taken place", and their row stays in `sign_ups`.

### Slice 3: accounts (register, Google sign-in, linking)
- [AC-27] A visitor who sends `POST /api/auth/register` with an e-mail that is not valid or a password shorter than 8 characters gets `422`, and no new row appears in `users`.
- [AC-28] A Google callback whose `state` does not match the one stored in the session is refused: the visitor lands on `/login` with "Sign-in with Google failed, please try again", and no row in `users` changes.
- [AC-29] A Google sign-in whose e-mail is not verified by Google but already belongs to an account is refused: the visitor lands on `/login` with "Sign in with your password for this e-mail", no new row appears in `users`, and the existing account is not linked.

### Slice 4: organizer creates and edits events, sees sign-ups
- [AC-30] An organizer who sends `POST /api/events` or `PUT /api/events/:id` with an empty title or place, a date that is not in the future, or a number of places that is not a whole number of at least 1 gets `422`, and nothing changes in `events`.
- [AC-31] A member, or an organizer of another club, who sends `PUT /api/events/:id` or `GET /api/events/:id/sign-ups` for a club's event, or `POST /api/events` for that club, gets `403`, and nothing changes in `events`.
- [AC-32] An organizer who sends `PUT /api/events/:id` or `GET /api/events/:id/sign-ups` for an event id that does not exist or is not a number gets `404`.
- [AC-33] An organizer who sets the places of an event below the number of members already signed up gets `409` with "More members are already signed up than that", and the `events` row keeps its old number of places.
- [AC-34] An organizer who edits an event whose date has passed gets `409` with "This event has already taken place", and the `events` row does not change.
- [AC-35] A visitor who is not signed in and sends `POST /api/events`, `PUT /api/events/:id` or `GET /api/events/:id/sign-ups` gets `401`, and nothing changes in `events`.
- [AC-36] An organizer who signs up for an event of a club they organize gets `403` with "You organize this event", and no new row appears in `sign_ups`; an organizer of another club signs up for the same event as usual.

### Slice 6: administrator
- [AC-37] An administrator who creates a club with a new name sees it on `/admin`, and one new row appears in `clubs`.
- [AC-38] An administrator who creates a club with an empty name gets `422`, and with a name that already exists gets `409`; no new row appears in `clubs`.
- [AC-39] An administrator who makes a member with a given e-mail an organizer of a club sees that member listed for the club; one new row appears in `club_organizers`, and that member can then create events for the club.
- [AC-40] An administrator who adds an organizer with an e-mail that has no account gets `404`, and who adds the same person twice gets `409`; `club_organizers` does not change.
- [AC-41] An administrator who removes an organizer from a club no longer sees them listed; the row is gone from `club_organizers`, and that user gets `403` when creating an event for the club.
- [AC-42] A member or an organizer who sends `GET /api/admin/clubs`, `POST /api/admin/clubs`, `POST /api/admin/clubs/:id/organizers` or `DELETE /api/admin/clubs/:id/organizers/:userId` gets `403`, and a visitor who is not signed in gets `401`; nothing changes.

### Slice 7: my sign-ups
- [AC-43] On /events a signed-in user can switch between "All events" and "My sign-ups"; "My sign-ups" shows only the events they are signed up for (mySignUpId is not null), and an empty list says "You are not signed up for any upcoming event." A third option "My clubs" shows only events of clubs I am a member of (isMember true).

### Slice 8: club description
- [AC-44] An administrator can give a club an optional description (trimmed, at most 500 characters); it is shown on /admin and on the event page. A longer description gets 422 InvalidClubInput and no club is created.

### Slice 9: delete an event
- [AC-45] An organizer of the event's club can delete an upcoming event: DELETE /api/events/:id answers 204 and the event and its sign-ups are gone. A member or an organizer of another club gets 403 NotClubOrganizer, an unknown id or "abc" gets 404 EventNotFound, a past event gets 409 EventInPast, a visitor gets 401; in every refused case nothing changes.

### Slice 10: club membership
- [AC-46] Every club has a join code of 8 letters and digits, unique; the administrator sees it on /admin and an organizer of the club sees it on the event page; a member who does not organize the club never gets the code from the API.
- [AC-47] A signed-in user who enters a join code on /events becomes a member of that club: POST /api/clubs/join with { code } answers 201 with the club; the code is trimmed and not case-sensitive; an unknown code gets 404 InvalidJoinCode, joining the same club twice gets 409 AlreadyMember, a visitor gets 401; nothing changes when refused.
- [AC-48] Only members of the event's club can sign up: anyone else gets 403 NotClubMember and no sign-up row; an organizer of a club counts as its member (the AC-36 rule still applies to their own club). On /events an event of a club I am not in shows "Join the club to sign up" instead of the Sign up button. Each card on /events shows the club name.

### Slice 11: realistic demo data
- [AC-49] In development the seed creates three clubs with descriptions, one demo user per role and seven future events, idempotently; the production seed is unchanged.

### Slice 12: edit a club
- [AC-50] An administrator can edit a club's name and description (trimmed, max 500 chars, the join code stays the same) via PATCH /api/admin/clubs/:id, where on /admin each club card has an Edit button that opens the form; duplicate names get 409 ClubNameTaken, empty names or long descriptions get 422 InvalidClubInput, unknown club ids get 404 ClubNotFound, non-admins get 403 NotAdmin, and visitors get 401.

### Slice 13 – session timeout
- [AC-51] A session expires after 2 hours without any request. Every request while signed in moves the expiry 2 hours forward (rolling). The session cookie carries that expiry, and the row in the session table expires at the same time. After expiry, the next page or API call is treated as signed out (302 to /login for pages, 401 for the API).

## Traceability
<!-- Filled in from Exercise 3 onward: each AC id, and the test that names it. -->
| Criterion | Test |
| --- | --- |
| AC-1 | test/slice1.test.js "AC-1: GET /api/events returns only future events sorted by date with freePlaces" |
| AC-2 | test/eventService.test.js "AC-2: sign-up adds one row…"; test/api.test.js "AC-2: POST … answers 201" |
| AC-3 | test/eventService.test.js "AC-3: full event throws EventFull…"; test/api.test.js "AC-3: … full event answers 409" |
| AC-4 | test/eventService.test.js "AC-4 and AC-22: a second sign-up throws AlreadySignedUp…" |
| AC-5 | test/eventService.test.js "AC-5: cancelling my own sign-up…"; test/api.test.js "AC-5: DELETE … answers 204" |
| AC-6 | test/organizerService.test.js "AC-6: an organizer creates an event for their club and one row appears"; test/api.test.js "AC-6: org1 POST /api/events … answers 201…" |
| AC-7 | test/organizerService.test.js "AC-7: an organizer changes the place and the row shows the new place"; test/api.test.js "AC-7: org1 PUT /api/events/:id with a new place answers 200…" |
| AC-8 | test/organizerService.test.js "AC-8: a member who creates an event gets NotClubOrganizer…" and "AC-8: a member with bad data still gets NotClubOrganizer…"; test/api.test.js "AC-8: member POST /api/events answers 403…" |
| AC-9 | test/organizerService.test.js "AC-9: the organizer sees the names of signed-up members…", "AC-9: getEvent …" (3 tests) and "AC-9: listMyClubs …"; test/api.test.js "AC-9: … GET /api/events/:id/sign-ups answers 200…", "AC-9: GET /api/events/:id as organizer…" and "AC-9: GET /api/me/clubs…" |
| AC-10 | test/authService.test.js "AC-10: Google sign-in links existing account with same verified e-mail…" |
| AC-11 | test/eventService.test.js "AC-11: two signUpForEvent calls at the same time…"; test/api.test.js "AC-11: … one 201, one 409" |
| AC-12 | test/describe.test.js "AC-12: …" (6 tests with fake clients: text, 429, empty answer, timeout, 80-word cut, no key); test/organizerService.test.js "AC-12: suggestEventDescription by a member throws NotClubOrganizer…" and "AC-12: … by the organizer, with a fake client…"; test/api.test.js "AC-12: with process.env.GEMINI_API_KEY set to '' … answers 200 with suggestion null…" |
| AC-13 | test/slice1.test.js "AC-13: GET /events without a cookie answers 302…" |
| AC-14 | test/slice1.test.js "AC-14: POST /api/auth/login with a seeded e-mail and a wrong password answers 401…" |
| AC-15 | test/slice1.test.js "AC-15: after runSeeds()…" |
| AC-16 | test/slice1.test.js "AC-16: sign in, POST /api/auth/logout…" |
| AC-17 | test/slice1.test.js "AC-17: calling runSeeds() twice…" |
| AC-18 | test/authService.test.js "AC-18: registerUser creates a user with bcrypt hash…"; test/api.test.js "AC-18: POST /api/auth/register answers 201…" |
| AC-19 | test/authService.test.js "AC-19: new verified profile creates user with google_id…"; test/api.test.js "AC-19: new user registration via Google Sign-In" |
| AC-20 | test/eventService.test.js "AC-20: … throw EventNotFound"; test/api.test.js "AC-20: … answer 404" |
| AC-21 | test/eventService.test.js "AC-21: a past event throws EventInPast"; test/api.test.js "AC-21: a past event answers 409" |
| AC-22 | test/eventService.test.js "AC-4 and AC-22: …"; test/api.test.js "AC-22: a second sign-up answers 409" |
| AC-23 | test/eventService.test.js "AC-23: … throws NotOwner…"; test/api.test.js "AC-23: … answers 403 NotOwner…" |
| AC-24 | test/api.test.js "AC-24: without any cookie … gets 401…" |
| AC-25 | test/eventService.test.js "AC-25: … throws SignUpNotFound"; test/api.test.js "AC-25: … answers 404" |
| AC-26 | test/eventService.test.js "AC-26: … throws EventInPast…"; test/api.test.js "AC-26: … answers 409" |
| AC-27 | test/authService.test.js "AC-27: registerUser throws InvalidEmail…"; test/api.test.js "AC-27: POST /api/auth/register with invalid email or short password answers 422…" |
| AC-28 | test/api.test.js "AC-28: Google callback with wrong state answers 302 to /login?error=state" |
| AC-29 | test/authService.test.js "AC-29: signInWithGoogle with unverified email … throws UnverifiedEmailTaken…"; test/api.test.js "AC-29: Google callback with unverified email … redirects to /login?error=use_password" |
| AC-30 | test/organizerService.test.js "AC-30: empty title or place, a date not in the future, bad places or no clubId…" and "AC-30: updateEvent with an empty place…"; test/api.test.js "AC-30: org1 POST with an empty title answers 422…" |
| AC-31 | test/organizerService.test.js "AC-31: an organizer of another club cannot create, edit or list sign-ups…" and "AC-31: a club that does not exist gives NotClubOrganizer"; test/api.test.js "AC-31: org2 POST for club1, PUT and GET sign-ups … answers 403…" |
| AC-32 | test/organizerService.test.js "AC-32: an event id that does not exist or \"abc\" gives EventNotFound"; test/api.test.js "AC-32: org1 PUT and GET sign-ups for id 999999 and for \"abc\" answers 404…" |
| AC-33 | test/organizerService.test.js "AC-33: places below the members already signed up give CapacityBelowSignUps…"; test/api.test.js "AC-33: … org1 PUT with capacity 1 -> 409 CapacityBelowSignUps…" |
| AC-34 | test/organizerService.test.js "AC-34: editing an event whose date has passed gives EventInPast…"; test/api.test.js "AC-34: event 2 days in the past; org1 PUT with valid data -> 409 EventInPast…" |
| AC-35 | test/api.test.js "AC-35: no cookie: POST, PUT and GET sign-ups -> all 401…" |
| AC-36 | test/organizerService.test.js "AC-36: org1 calling signUpForEvent for an event of club1 throws OrganizerCannotSignUp…" and "AC-36: org2 (organizer of club2) … succeeds…"; test/api.test.js "AC-36: org1 POST /api/events/:id/sign-ups on a club1 event -> 403…" |
| AC-37 | test/adminService.test.js "AC-37: createClub by admin returns the club and listClubs has it"; test/api.test.js "AC-37: admin creates a club and sees it in the list" |
| AC-38 | test/adminService.test.js "AC-38: empty name -> InvalidClubInput, existing name -> ClubNameTaken; clubs row count unchanged in both" and "AC-38: createClub without a name is refused"; test/api.test.js "AC-38: empty or duplicate club name is refused" |
| AC-39 | test/adminService.test.js "AC-39: addOrganizer by e-mail (upper case + spaces in the input still works) -> row in club_organizers, listClubs shows the user, and createEvent for that club by that user now succeeds"; test/api.test.js "AC-39: admin adds an organizer by e-mail" |
| AC-40 | test/adminService.test.js "AC-40: unknown e-mail -> UserNotFound, same person twice -> AlreadyOrganizer, club id 999999 and 'abc' -> ClubNotFound; club_organizers count unchanged" and "AC-40: addOrganizer without an e-mail is refused"; test/api.test.js "AC-40: unknown e-mail, second add and unknown club are refused" |
| AC-41 | test/adminService.test.js "AC-41: removeOrganizer -> row gone, not listed, and createEvent by that user now throws NotClubOrganizer; removing someone who is not an organizer -> OrganizerNotFound"; test/api.test.js "AC-41: admin removes an organizer" |
| AC-42 | test/adminService.test.js "AC-42: a member and an organizer calling each of the four functions -> NotAdmin; nothing changes"; test/api.test.js "AC-42: member gets 403 and visitor 401 on all admin routes" and "AC-42: /api/auth/me tells the page the user is an admin" |
| AC-43 | test/filter.test.js (5 tests "AC-43: filterEvents …"); checked in the browser as a member (filter, empty text, mode kept after Sign up / Cancel) |
| AC-44 | test/adminService.test.js (3 tests "AC-44: …"); test/api.test.js "AC-44: admin creates a club with a description"; test/organizerService.test.js "AC-44: getEvent returns the club name and description"; checked in the browser on /admin and an event page |
| AC-45 | test/organizerService.test.js (4 tests "AC-45: …"); test/api.test.js "AC-45: DELETE /api/events/:id"; checked in the browser as an organizer (confirm, Cancel keeps the event, OK goes to /events) and as a member (no button) |
| AC-46 | test/adminService.test.js "AC-46: new clubs get different 8-character join codes…"; test/organizerService.test.js "AC-46: getEvent gives joinCode to an organizer… and not to a member"; checked in the browser on /admin and on an event page as an organizer |
| AC-47 | test/membershipService.test.js (5 tests "AC-47: …"); test/api.test.js "AC-47: POST /api/clubs/join …"; checked in the browser (wrong code, join, join again) |
| AC-48 | test/eventService.test.js (3 tests "AC-48: …"); test/api.test.js "AC-48: sign-up by a non-member answers 403 NotClubMember"; checked in the browser as a non-member before and after joining |
| AC-49 | test/seed.test.js "AC-49: production seed (demoUsers: false) has 1 club, 4 events, and no demo users", "AC-49: development seed creates 3 clubs with descriptions, 3 demo users (admin, organizer, member), and 7 future events", and "AC-49: running development seed twice is idempotent" |
| AC-50 | test/adminService.test.js (tests "AC-50: …"); test/api.test.js (tests "AC-50: …"); checked in the browser on /admin |
| AC-51 | test/sessionTimeout.test.js "AC-51: the session cookie and the session row expire 2 hours after the last request, and every request renews them" |

## Spec vs result
<!-- After the agent builds the slice: which criteria passed, which it missed or reinterpreted, and what you changed in this spec because of it. -->
### Slice 1
- Passed: AC-13 (redirect to /login, and 401 for the API), AC-14 (wrong password message), AC-15 (only future events, read from the table; a deleted row disappears), AC-16 (Sign out ends the session).
- Missed: no criterion said what happens on a second start, so the seed created a new club and duplicated the events every time; fixed with migration 002 (unique club name) and a seed that looks the club up by name.
- Interpreted differently: the login answered 400 and showed raw server errors; changed by hand to 401, a generic message for server errors and a new session on sign-in. Opening `/` showed "Cannot GET /", because no criterion covers the root address; `/` now redirects to `/events`.
- Changed: added AC-17 about starting the app twice. Added account creation (the goal, the `/register` screen, AC-18 and AC-19), because AC-10 assumed a registration that the spec never described.

### Slice 2
- Passed: AC-2 to AC-5, AC-11 and AC-20 to AC-26, each with a service test and an API test (22 tests); checked again by hand with curl (201, 409, 401, 403, 204) and in the browser.
- Missed: no criterion says how long the seeded events stay in the future. The seed dates them from the first start, so ten days later `/events` was empty; for now I moved the dates by hand in Neon.
- Interpreted differently: AC-3 says the member "sees No places left"; the screen shows that text instead of a Sign up button when an event is full, and a 409 from a race shows the same text in the card.
- Changed: added AC-20 to AC-26 for the refusals before building; after the agent's questions, AC-20 also covers an id that is not a number (404, not 500) and AC-23 also covers an organizer (403).

### Slice 3
- Passed: AC-10, AC-18, AC-19 and AC-27 to AC-29, with service tests (a fake Google client, no network) and API tests (35 tests in all); checked by hand in the browser with my real Google account: a new Google-only account (AC-19), then the same Gmail registered with a password and linked on the next Google sign-in, one row with both a password and a google_id (AC-10).
- Missed: the spec did not say what happens when an unverified Google e-mail belongs to an existing account, because users.email is unique and a second account is impossible; decided before building that the sign-in is refused (AC-29, and the Linking line in Auth). It also did not say that e-mails are compared without regard to capital letters; registration and sign-in now lowercase them.
- Interpreted differently: nothing.
- Changed: added AC-27 to AC-29 and rewrote the Linking line before building.

### Slice 4
- Passed: AC-6 to AC-9 and AC-30 to AC-36, with service tests in test/organizerService.test.js and API tests (66 tests in all); checked by hand in the browser as Alice (organizer) and Bob (member): Alice created an event, changed its place and saw Bob's name under "Who is coming"; Bob saw no Edit, no sign-up list and no New event; /events/999999 showed "This event does not exist"; Alice's sign-up for her own club's event was refused with "You organize this event".
- Missed: the database never linked an organizer to a club, only `users.role`, so "an organizer of that club" could not be checked; added migration 005 (`club_organizers`) and a Constraints line before building. The spec did not say whether an organizer can sign up for events; decided they cannot for their own club's events (AC-36). The pages needed two read APIs that no criterion named (one event with `canManage`, and the clubs I organize); added them with tests under AC-9.
- Interpreted differently: the UI line promised sign up and cancel on the event page; they stay on `/events`, and I changed the UI line. A member who opens `/events/new` by hand sees "Only an organizer of a club can create events"; the server refuses anyway (AC-8).
- Changed: added AC-30 to AC-36, two Constraints lines (club_organizers decides rights; an organizer cannot sign up for their own club's events) and the new UI line.

### Model feature (AC-12)
- Passed: AC-12 with six service tests on fake clients (no network: a text answer, a 429, an empty answer, a model that never answers with a 50 ms timeout, a 120-word answer cut to 80, no key), two rights tests and an API test with the key emptied (75 tests in all); checked by hand: with the real key the button filled the description; started with `GEMINI_API_KEY=` empty, it showed "No suggestion right now, please write the description yourself" and my own text stayed in the field.
- Missed: the spec did not say in which time zone the date goes to the model. The date was sent in UTC, so the model wrote 9:08 for an event at 11:08; the button now sends the date as the organizer sees it. It also did not say plain text: the first answer used Markdown asterisks; the prompt now asks for plain text.
- Interpreted differently: the "short notes" are a separate field under the description, marked "Not saved", so they never end up in the event.
- Changed: named the model and the reason, what leaves the app, and that only an organizer of the club may call it, before building.

### MCP tools
- Passed: the three tools in the MCP table call the same service functions as the HTTP API (`getUpcomingEvents`, `getEvent`, `listSignUpsForEvent`), so the same rules apply; the token tests in test/mcpToken.test.js check that only the SHA-256 hash is stored (79 tests at that point). Checked by hand with a token kept only in the shell: with Alice's token the tools listed the events, showed "1 of 50 places taken" and the name "Bob Member"; with Bob's token `list_event_sign_ups` answered "Only an organizer of this club can do that"; with no token every tool answered "Not signed in".
- Missed: migration 006 had reached only the test database, so the first live run failed with "relation mcp_tokens does not exist"; fixed with `npm run migrate` on the real one. `getUpcomingEvents` returns `date`, not `event_date`, so the list first showed "undefined" for every date; the tools now print the date with `toISOString()`.
- Interpreted differently: the exercise 3 self-check reads every `.js` file with "mcp" in its path for SQL, so the SQL file for tokens counted as "the MCP server writes its own queries"; renamed it `src/data/tokenRepository.js`. The SQL stays in `src/data/`, as the layers require.
- Changed: added the "Who is calling" line under the MCP table before building.

### Slice 1 tests (AC-1, AC-13 to AC-17)
- Passed: all six tests in test/slice1.test.js passed at once, because the code was built in exercise 2 (85 tests in all). AC-1 inserts events out of date order and checks that they come back sorted.
- To show the tests bite: with `ON CONFLICT (name) DO NOTHING` removed from the seed, only AC-17 failed (duplicate key `clubs_name_key`); restored with `git restore`.
- Changed: nothing in the spec.

### Slice 6
- Passed: AC-37 to AC-42, with service tests in test/adminService.test.js and API tests in test/api.test.js.
- Clubs have a name only (the topic form also listed a description — planned next); the admin is chosen with ADMIN_EMAIL at start (no screen to make someone admin); /api/auth/me already returned role, so no code change was needed there.

### Slice 7
- Passed: AC-43. The filter runs in the browser on the list already loaded (no new API); the rule is a small pure function filterEvents, tested on its own.

### Slice 8
- Passed: AC-44 (migration 007 adds clubs.description NOT NULL DEFAULT '', so old clubs get an empty description). Not done: editing a description later — it can only be set when the club is created, so the seeded Coding Club has none.

### Slice 9
- Passed: AC-45. "Cancel an event" from the topic form is done as delete: the event and its sign-ups go (sign_ups.event_id has ON DELETE CASCADE). The checks are the same and in the same order as for editing, inside a transaction with FOR UPDATE. In the browser the button first got "This page does not exist." because the dev server had been started before the new route — a restart fixed it.

### Slice 10
- Passed: AC-46 to AC-48. Built on a separate git branch and merged when everything was green. The new rule made 22 older sign-up tests fail only because their users were not members; they were fixed by adding makeMember(...) — no assertion was changed. Migration 008 gives every existing club its own random code (a volatile DEFAULT is evaluated per row). Sign-ups made before the rule stay.

### Slice 11
- Passed: AC-49. The first plan counted all events globally and would have changed the production seed; the first seed.js edit changed base event dates; Coding Club had no description in dev; `.section-divider` was invisible. Decided: demo data only in the demoUsers branch, per-event idempotency, and fixed 18:30 Bulgarian time (16:30 UTC).

### Slice 12
- Passed: AC-50. A PATCH without a description keeps the current one; non-string name or description is rejected with 422. findClubById now also selects description (not the join code, which stays private). The first rethrow test mocked every query and never reached the UPDATE - fixed to mock only "UPDATE clubs". The first UI had unlinked labels, no focus handling and inline styles - fixed. Description in the club card is clamped to three lines so all cards line up.
