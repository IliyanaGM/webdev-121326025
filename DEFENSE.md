# Defence notes

## What it does

Club Events lets the members of student clubs see upcoming events and sign up for a place, and lets each club's organizers create, edit and delete their events and see who is coming. An administrator creates clubs and chooses their organizers; members join a club with its join code.

Demo on the live site (https://webdev-121326025.onrender.com): sign in as a member → join a club with its code → sign up for an event (free places go down) → cancel; then as an organizer → new event with a description suggested by the model → the list of who signed up; then a second member trying to cancel someone else's sign-up gets 403.

## The three files I will open

1. `src/services/eventService.js`, because it shows the rules being enforced in one place: `signUpForEvent` refuses a past event, a full event, a second sign-up, an organizer of that club and a non-member, and it runs inside a transaction that locks the event row (`FOR UPDATE` in `eventRepository.js`), so two people asking for the last place get one 201 and one 409 (AC-11).
2. `src/routes/eventRoutes.js`, because it shows the boundary between layers: a route only reads the request, calls one service function with the signed-in user's id and turns the service's named errors into status codes (`handleError`); it contains no rules and no SQL.
3. `mcp-server/server.js`, because it is a second front door into the same data: its tools call the same service functions as the web API, run as the user who owns `MCP_TOKEN`, and a member's token cannot list who signed up.

## Decisions I can defend

- Stack: Node.js with Express, PostgreSQL on Neon, plain HTML, CSS and JavaScript, deployed with Docker on Render. I rejected a front-end framework because the app is a handful of forms and lists, and plain pages load fast (Lighthouse 100/100 on /events) with no build step. I rejected an ORM so that every query is plain, parameterised SQL I can read in the repositories. A much larger, more interactive interface would change my mind about the framework.
- Where the rules live: in the services (`eventService`, `adminService`, `membershipService`, `authService`). Routes and the MCP server only call them, and repositories only run SQL. That is why the services have 100% line and branch coverage and the rest of `src` 96.8%: if a rule is broken, a service test fails. I rejected checking rules in the pages, because anyone can call the API directly; the page only hides buttons for convenience.
- Authentication and authorization: e-mail and password (bcrypt, at least 8 characters and at most 72 bytes) or Google sign-in, with a server session in PostgreSQL and a cookie that is HttpOnly, SameSite=Lax and Secure in production. The session ends after 2 hours without any request, and every request moves that time forward (AC-51); logging out deletes it at once. Authentication answers "who are you"; authorization is checked per action in the services: only an organizer of that club may create, edit or delete its events or see its sign-ups, only the owner may cancel a sign-up (403 NotOwner, AC-23), only members may sign up (AC-48), only the administrator manages clubs. After my partner's review I added a limit of 10 failed sign-ins per 15 minutes, equal timing for unknown e-mails and security headers. I would add a CSRF token if the app had to support old browsers without SameSite.
- The model, and why that one: `gemini-3.5-flash-lite` through the Gemini API writes a suggested event description (at most 80 words) from the title, date, place and notes. I chose the lite model because the task is short and simple, so the cheapest fast model is enough (about $0.00035 per call). Only the organizer of that club can call it, the page labels the text as a suggestion to check, and if the model is slow, rate-limited or broken the form still works with a fallback message. Since the review it is limited to 10 calls per user per 15 minutes and refuses over-long input before calling. I rejected sending any names or e-mails to the provider.
- What the MCP server exposes, and what it deliberately does not: three project tools, `list_upcoming_events`, `get_event` and `list_event_sign_ups`, plus the two course tools from exercise 1. Every project tool runs as the user who owns `MCP_TOKEN` (only its SHA-256 hash is stored) and goes through the same services, so a member's token cannot list sign-ups and no token means "Not signed in". It deliberately exposes nothing that writes: no sign-up, no event changes, no club administration, and no e-mails or passwords. Tokens do not expire yet; that is a known gap.
- The database shape: `users`, `clubs`, `events` (belongs to a club), `sign_ups` (one user, one event, unique together), `club_organizers` and `club_members` (many-to-many between users and clubs), `mcp_tokens`, the `session` table, and `schema_migrations`. Eight numbered migrations build it. Uniqueness and foreign keys are in the database, not only in code, so even a bug in the code cannot create a second sign-up for the same person.

## How I know it works

- 211 automated tests run in CI on every push (GitHub Actions: tests, coverage, MCP check, spec check). Every acceptance criterion from SPEC.md is named in at least one test (AC-1 to AC-50), and every fix from the review has its own test named R4, R5, R7, R8, R9 and R11, committed red before the fix.
- Coverage: services 100% lines and branches; all of `src` 96.8% lines. Coverage tells me every line ran in a test, not that every rule is right: a test can run a line and check the wrong thing, which is why each test checks the database row as well as the answer.
- By hand on the live site: sign-ups survive redeploys; `/api/events` without a cookie answers 401; a second member deleting another member's sign-up answers 403; the cookie flags; rollback on Render; a wrong `DATABASE_URL` fails the deploy while the old version keeps serving; keyboard-only walkthrough; Lighthouse 100/100 on /events with CLS 0.028. Details are in READINESS.md and docs/UI.md.

## What is wrong with it

These are the limits I chose to accept for this version, ranked by risk, each with why it is acceptable now and what I would do next (the same list is in READINESS.md). The review's real findings are already fixed.

1. Password reset is not built. Members with a Google account can always sign in with Google; for the others the administrator helps. Next: a reset link by e-mail, which needs an e-mail provider.
2. There is no separate CSRF token. Every request that changes data needs the session cookie, which is SameSite=Lax, and a JSON body, so another site's form cannot trigger it in any current browser. Next: a token if older browsers had to be supported.
3. A club's join code is fixed once created. It is random (8 characters, about 4 billion possibilities) and only the club's organizers and the administrator can see it. Next: a "new code" button for the administrator.
4. MCP tokens do not expire. The MCP server is not on the internet, runs only on the machine of whoever starts it, its tools only read, and only the token's hash is stored. Next: an expiry date and a revoke command.
5. The free Render plan sleeps after 15 minutes without traffic, so the first request is slow. On a paid plan this goes away; before the defence I open the site early.
6. The sign-in and model limits are counted in the server's memory. That is correct for the single instance the app runs on; with several instances they would move to the database.

## The thing in this repository I did not write and cannot explain

How `connect-pg-simple` behaves when two requests change the same session at the same time. I know what it does for me: the session survives a restart and a redeploy because it lives in PostgreSQL, not in memory; each row gets the same expiry time as the cookie (2 hours after the last request, AC-51), and the library deletes expired rows every 15 minutes by default. But I have not read how it handles two parallel writes to one session. If asked, I will say that plainly.