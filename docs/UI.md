# UI checklist

<!-- Exercise 4 hands this in. Tick an item only when you have checked it, and replace
     the "how I checked" line with what you actually did. An unticked box is not a
     failure: it is a gap you then write into READINESS.md. A ticked box you cannot
     demonstrate at the defence is worse than an unticked one. -->

"Modern" is not a style. It is a short list of things a user notices when they are
missing: the screen tells you what is happening, you can get through it with a keyboard,
the text is readable, and nothing jumps around while it loads.

All checks were done on 15 December 2026, on the live site
https://webdev-121326025.onrender.com and on the development copy in Codespaces.
Screenshots are in [docs/ui](ui/).

## Layout and typography

- [x] **One spacing scale and one type scale.** Sizes come from a small set of design tokens, not from numbers typed where they were needed.
  - how I checked: all colours, font sizes and spacings live in `public/css/tokens.css` (type scale `--font-size-sm/base/md/lg/xl`, spacing scale `--spacing-xs/sm/md/lg/xl/2xl`). I searched the CSS and the four views with `grep -nE "(font-size|margin|padding|gap)[a-z-]*:[^;]*[0-9.]+(rem|px)" public/css/base.css src/views/*.html public/*.html | grep -v "var(--"` and it returns nothing. Values that are not part of the scale on purpose: 1px borders, the 44px touch-target minimum, max-widths and line-heights. No hex colours outside `tokens.css`.
- [x] **Responsive at 380, 768 and 1280 pixels wide.** No horizontal scrollbar, no text running under another element.
  - how I checked: DevTools device toolbar at 380, 768 and 1280 px on /events (screenshots below) and at 380 px on /admin. In the Console `document.documentElement.scrollWidth` equals the screen width (380 = 380), so there is no horizontal scroll. Cards go from three columns to two to one, and the "Join a club" panel moves under the list on narrow screens.
- [x] **Nothing jumps while the page loads.** Images and cards reserve their space before their content arrives.
  - how I checked: Lighthouse (mobile) on the live /events page. Cumulative Layout Shift was 0.111 at first. I measured the cause with a `PerformanceObserver` for `layout-shift`: the filter buttons appeared above the list after loading, and the header row grew from 35 to 44 px when the theme toggle was added. The filter row now keeps its place from the start (`visibility: hidden` until loaded) and the header row is 44 px from the start. After the fix CLS is 0.028 (below 0.1), Performance 100.

## The four states, on every screen

A screen that only handles "it worked" is a screen that lies to the user on the day it matters.

- [x] **Loading.** Something tells the user the app is working, within about 100 ms.
  - how I checked: DevTools Network with a custom very slow profile (10 s latency). /events shows "Loading events…" and the header shows "Loading user…" right away; the event page, the event form and /admin show their own "Loading…" text. Screenshot: events-loading.png.
- [x] **Empty.** The screen says what this list is for and what to do next, instead of showing nothing.
  - how I checked: signed in as an organizer with no sign-ups and chose "My sign-ups": the page says "You are not signed up for any upcoming event." The "My clubs" filter and /admin with no organizers ("No organizers yet.") also have their own text. Screenshot: events-empty.png.
- [x] **Error.** A sentence a person can read. Never a raw JSON body, never a stack trace, never just "Error".
  - how I checked: blocked the `/api/events` request in DevTools (Network request blocking): the page shows "Could not load events. Please try again later." Wrong join code, adding an e-mail that has no account ("No user with that e-mail") and a duplicate club name ("A club with that name already exists") show sentences from the server's `message` field. Screenshot: events-error.png.
- [x] **Success.** The user can see that what they did took effect, without reloading the page to find out.
  - how I checked: signed in as a member and pressed "Sign up" on an event: the card changes to "You are signed up" with "Cancel sign-up", and the free places go from 15 to 14 without a reload. Joining a club, adding an organizer and editing a club also update the page at once. Screenshot: events-success.png.

## Keyboard and accessibility

- [x] **The main flow works with the keyboard alone.** Sign in, do the core action, sign out, without touching the mouse.
  - how I checked: on the live site, without the mouse: Tab to E-mail and Password, Enter to sign in, Tab to "Sign up" on an event and Enter, Tab to "Cancel sign-up" and Enter, Tab to "Sign out" and Enter. Everything worked and the focus was visible at every step.
- [x] **The focused element is visible.** A `:focus-visible` outline that is not switched off.
  - how I checked: `base.css` has `a:focus-visible, button:focus-visible, input:focus-visible, textarea:focus-visible, select:focus-visible, .btn:focus-visible { outline: 3px solid var(--color-focus); outline-offset: 2px; }` and no rule sets `outline: none`. Seen while tabbing through the pages in light and dark mode. Screenshot: focus.png.
- [x] **Text contrast is at least 4.5:1.** Name the tool you measured with.
  - how I checked: Chrome/Edge DevTools colour picker on the muted text (the lightest text we have): #5c636a on white is 6.09:1, AA passes (AAA 7:1 is not reached). Dark mode muted #94a3b8 on the card #1e293b is 5.71:1 and on the panel #273548 is 4.85:1 (worked out with the WCAG formula). Lighthouse Accessibility on /events gives 100, which includes its colour-contrast audit. Screenshot: contrast.png.
- [x] **Every input has a label** a screen reader reads, not just placeholder text.
  - how I checked: read every form: login, register, the event form, "Join a club", New club, Edit club and "Add organizer" all use `<label for="…">` linked to the input id; hints are linked with `aria-describedby`. The only placeholder (`name@example.com`) sits under the visible "Add organizer" label. Lighthouse "Form elements have associated labels" passes.
- [x] **The page has a correct `<title>` and `lang`.**
  - how I checked: every page has `<html lang="en">` and its own title: "Upcoming Events - Club Events", "Event Details - Club Events", "Event Form - Club Events", "Administration - Club Events", "Sign In - Club Events", "Create Account - Club Events". Lighthouse also reported "Heading elements are not in a sequentially-descending order"; I fixed the heading order (h1 → h2 → h3 on every page) and Accessibility went from 98 to 100.
- [x] **Touch targets are at least 44 pixels.**
  - how I checked: `button`, `.btn`, the header links, the filter buttons, `.btn-secondary`, `.btn-danger-secondary` and the theme toggle all have `min-height: 44px`. I measured with `getBoundingClientRect()` in the Console: "Sign out" was only 35 px, and plain buttons have the same padding and font size, so I added the minimum to the `header button`, `button` and `.btn` rules; now they are at least 44 px. Text links inside sentences ("No account? Create one") are not counted.

## The model feature

- [x] **It shows that it is thinking.** A model call is slow and a free service may have been asleep; a frozen button is the worst possible answer.
  - how I checked: with Network on a slow profile, pressing "Suggest description" changes the button to "Suggesting…" and disables it, so it cannot be pressed twice. Screenshot: model-thinking.png.
- [x] **It shows when it failed,** and the rest of the screen still works.
  - how I checked: with the model request failing, the page says "No suggestion right now, please write the description yourself", the button becomes active again and the rest of the form can still be filled and saved. Automated tests cover a 429, a timeout and an empty answer from the model (AC-12). Screenshot: model-failure.png.
- [x] **The user can tell the model's suggestion from a fact.** It is labelled as a suggestion, not presented as data the app knows.
  - how I checked: the suggestion only fills the Description field, which the organizer can edit before saving; under it the page says "Suggested by the model - please check and edit it before saving." (an `aria-live` note linked to the field with `aria-describedby`). The notes field says "Short notes for the model … Not saved." Screenshot: model-suggestion.png.

## Decisions

- [x] **Dark mode, or a written decision not to have one.**
  - what I decided and why: yes, dark mode. It follows the system setting (`prefers-color-scheme`) and the moon/sun button in the header lets the user choose; the choice is kept in `localStorage`. All dark colours are tokens in `tokens.css`. I chose neutral slate surfaces (#0f172a, #1e293b) with indigo only for accents, because a fully purple dark theme was tiring to read, and I checked that the muted text still has at least 4.5:1 contrast. Screenshot: dark.png.

## Evidence

Screenshots, all taken on 15 December 2026 (most on the live site):

The four states of /events:

![Loading: "Loading events…"](ui/events-loading.png)
![Empty: "You are not signed up for any upcoming event."](ui/events-empty.png)
![Error: "Could not load events. Please try again later."](ui/events-error.png)
![Success: "You are signed up" and 14 places free](ui/events-success.png)

The model feature thinking, failing and suggesting:

![Thinking: "Suggesting…"](ui/model-thinking.png)
![Failing: "No suggestion right now, please write the description yourself"](ui/model-failure.png)
![Suggestion labelled as coming from the model](ui/model-suggestion.png)

Layout, dark mode, keyboard focus and contrast:

![/events at 1280 px](ui/events-1280.png)
![/events at 768 px](ui/events-768.png)
![/events at 380 px](ui/events-380.png)
![Dark mode](ui/dark.png)
![Focus outline while tabbing](ui/focus.png)
![Contrast of the muted text in DevTools: 6.09:1](ui/contrast.png)
![/admin](ui/admin.png)
![Lighthouse on live /events: Performance 100, Accessibility 100](ui/lighthouse.png)
