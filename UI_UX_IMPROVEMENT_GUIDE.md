# UI/UX Improvement Guide

## EMB BUSES — baseline: `PWA-dev`

This guide is based on the `PWA-dev` branch, which is the intended UI baseline for future work. Review this branch before proposing changes on any other branch. Keep the guide aligned with the actual implementation as it evolves.

## 1. Product goals and users

### Passenger portal

Passengers need to quickly find a bus by destination, route, or time, understand the departure and arrival direction, compare the next useful options, check fares, and reach booking/contact details. The interface serves Sinhala and English readers and supports mobile/PWA use, including offline status. Assume some passengers are in a hurry, outdoors, or using a small screen.

### Staff and admins

Staff maintain bus schedules and fares; admins also manage accounts and data tools. These journeys need accurate forms, clear validation, visible save status, and protection from accidental data changes. Audit the current `PWA-dev` admin experience directly before applying passenger-facing layout assumptions to it.

## 2. `PWA-dev` interface baseline

This section records the original branch as the reference point. The changes below are being implemented on `dev/ui-ux`; treat that branch as the evolving redesign and keep this baseline for comparison.

### Visual system

- **Brand:** EMB BUSES with a purple bus mark and a solid dark purple interface.
- **Dark canvas:** `#0f0a1a`. Surfaces use solid purple-black fills such as `#171026`, `#211736`, and `#2c1e47` rather than the translucent glass surfaces in the earlier branch.
- **Primary action/accent:** violet `#7c3aed`, with hover `#6d28d9`, bright accent `#a855f7`, and supporting violet `#8b5cf6`.
- **Light theme:** pale lavender `#f4f0fc`, white surfaces, dark purple text (`#1e1336`), and muted purple text (`#5b4b7a`).
- **Typography:** AFSandarenu is locally bundled for Sinhala. Latin text uses SF Pro Display/Text with system fallbacks; the SF Pro stylesheet is currently remote. Font Awesome files are local.
- **Shape and depth:** rounded 8–28px corners, violet borders, restrained shadows, and no active background blur (`--glass-blur: none`). The visual character is compact, high contrast, and app-like.
- **Service colors:** SLTB red, private cyan, expressway green, normal slate, semi-luxury amber, and luxury violet. Pair these colors with visible labels/icons; never rely on color alone.
- **Theme behavior:** the visible PWA-dev interface uses the solid purple theme and dark/light mode. The six accent palette system described in the earlier branch is not this branch's baseline.

### Desktop structure (from source and responsive rules)

- A fixed mini utility sidebar sits at the left, with bus/fare/booking navigation and language, theme, print, install, and staff actions.
- At wide desktop sizes, the page shell can show reserved advertising rails on both sides of the central application. The rails hide below 1220px. The page shell supports up to 1760px and its central app area up to 1240px.
- The compact header carries the EMB BUSES brand, location, Sri Lanka clock, and a mobile menu trigger.
- The content order prioritizes the next-bus strip, upcoming cards for four main routes, a compact route comparison with collapsible details, category tabs, search/filter controls, result controls, and the departure/arrival timetable.
- Schedule entries use compact strip-style cards. A unified grid and side-by-side direction layout are both available.

### Mobile structure (rendered at a 693px browser viewport)

- The header becomes compact and exposes a menu button; the utility sidebar becomes a slide-in drawer with a backdrop.
- The four upcoming route cards form a two-column grid.
- Detailed route comparison is initially collapsed, with a summary and a “details” control.
- Search remains in the main flow; detailed filters open in a modal with time-of-day chips, direction, service, operator, sort, clear, and apply controls.
- A fixed bottom navigation bar exposes all buses, Route 03, Route 122, expressway, fares, and search.
- Bus cards tighten into strip rows. Safe-area padding is included for mobile/PWA use.
- At 900px and below upcoming routes switch to two columns; at 768px mobile navigation and drawer behavior activate; at 480px the comparison grid becomes one column.

### What works well in the `PWA-dev` version

- It brings the next bus and main-route next departures above the full timetable.
- It provides a compact header, dedicated mobile bottom navigation, and a drawer for secondary actions.
- It reduces visual competition by collapsing the detailed route comparison.
- It keeps the search field in the main flow while moving advanced controls into an explicit filter dialog.
- It includes offline/online status, PWA safe-area spacing, a local Sinhala font, local icon fonts, and compact schedule rows.
- The tested mobile filter dialog opens and closes successfully and presents its full set of controls at the observed viewport.

### Baseline questions and risks to validate

1. **Content density above search:** next bus, four route cards, route comparison, and category tabs still precede the search field. Measure how long it takes a passenger to reach search on a phone and whether all four route cards are needed before it.
2. **Mobile text size:** at the 693px rendered viewport, route labels, destinations, counts, and bottom-navigation captions are compact. Test real phones and text zoom, especially with Sinhala strings.
3. **Bottom navigation reachability:** verify that it does not cover the final timetable rows, pagination, dialogs, or controls when the on-screen keyboard is open.
4. **Drawer accessibility:** verify focus entry/return, escape-to-close, backdrop behavior, scroll locking, and screen-reader labeling. The visible trigger has an accessible name, but the complete interaction still needs keyboard testing.
5. **Filter dialog:** test at 320–390px, landscape, 200% text zoom, and with longer Sinhala option labels. Verify focus containment, status announcement, apply/clear behavior, and whether active filters remain apparent after closing.
6. **Desktop ad rails:** determine whether reserved ad columns materially squeeze the central content at 1220–1480px and whether those placeholders are part of the desired product experience.
7. **External resources:** SF Pro and the desktop Singlish-to-Sinhala input helper depend on remote styles/scripts. Test a cold load and offline/slow network; retain readable fallbacks and an understandable mobile search path.
8. **Accessibility:** the inspected stylesheet contains input rules that remove default outlines, and no `:focus-visible` or `prefers-reduced-motion` rules were found. Confirm actual keyboard focus in every view and add explicit focus/reduced-motion behavior in a later implementation task.
9. **Language and color coverage:** verify all screens in Sinhala and English and in dark/light themes. Check text contrast on muted violet surfaces and ensure route/service colors remain understandable without color perception.
10. **Staff tools:** inspect the branch's current admin, fare, account, and data-tool workflows separately before making staff-specific recommendations.

These are hypotheses from source review and one rendered mobile-width view, not user-research findings. Validate them with passengers and staff.

## 3. Modern app and web design principles

Use these principles to evaluate each proposal against the current branch rather than copying a visual trend:

1. **Task-first hierarchy:** give the main passenger task—finding a useful bus—clear priority. Use the next-bus features to support the task without pushing search too far down.
2. **Progressive disclosure:** keep frequently used actions visible and group secondary filters/settings into understandable menus or dialogs.
3. **Responsive by content:** design for 320px, 375px, 390px, 768px, 1024px, 1280px, and 1440px. Reflow controls and content instead of shrinking desktop layouts.
4. **Readable transport data:** make time, destination, direction, route, operator, service type, exceptions, and booking action easy to scan in a stable order.
5. **Bilingual parity:** use actual Sinhala text when measuring line length and component height; test mixed Sinhala/Latin values and long destination/operator names.
6. **Accessible interactions:** use semantic controls, visible keyboard focus, logical focus order, dialog focus management, useful accessible names, screen-reader feedback for changing result counts, and comfortable touch targets (aim for 44×44 CSS px where practical).
7. **Predictable state:** make active route, filter count, selected language/theme, result count, loading, offline, empty, and error states easy to understand.
8. **Contrast and non-color cues:** preserve label/icon meaning alongside color, and verify text contrast on dark and light purple surfaces.
9. **Motion with intent:** keep movement short and informative; honor reduced-motion preferences and avoid animation as the only state cue.
10. **Performance and resilience:** prioritize schedule data, avoid unnecessary work on mobile, and keep essential search usable when remote fonts/scripts or network connectivity fail.
11. **Consistency across surfaces:** share tokens and behavior across public and staff screens while accounting for their different work patterns.
12. **Evidence before redesign:** use screenshots, task observation, analytics where available, and support feedback to decide which hypothesis to address first.

## 4. Prioritized improvement plan

### Implemented on `dev/ui-ux`

- **Light and dark surfaces:** shared theme tokens now give light mode a clear white-on-lavender surface hierarchy and dark mode a near-black purple hierarchy. Text, muted text, borders, controls, focus rings, and native select menus receive theme-aware styling.
- **English and Sinhala type:** AFSandarenu remains the Sinhala face. Latin UI text uses a locally bundled Noto Sans with a Sinhala-compatible x-height and tuned Sinhala sizing/line height, avoiding a remote font request.
- **Search and settings:** the Singlish helper is locally bundled. Its speed settings use a compact, volume-style slider with exactly three magnetized stops (Slow/Normal/Fast or Sinhala equivalents); the native range input has `min=0`, `max=2`, and `step=1`, so no in-between speed can be selected. The slider supports keyboard input and announces the selected speed. The repeated explanatory line is hidden, while the title and labels follow the active language. The compact popup is theme-aware and sized to stay within mobile viewports.
- **Chrome loading-loop fix:** the page-wide interface observer was rewriting the typing-speed heading with identical text on every mutation. That write generated another observed mutation indefinitely, starving the clock, API render, and other page updates. The heading is now updated only when its language/text actually changes. Cache version `ui15` ensures Chrome and installed PWA clients can fetch the corrected script.
- **Controls and PWA:** selects retain native semantics while using a consistent theme-aware appearance; the app shell, icon set, service-worker assets, offline snapshots, and responsive navigation have been updated as described in the implementation notes below.
- **Review rule:** continue to treat desktop and phone/PWA as distinct layouts. Do not simply scale desktop controls down; reflow navigation, search, overlays, and timetable content for touch and safe areas.

### P0 — Capture a trustworthy baseline

- Keep the browser and local checkout on `PWA-dev`; record the branch and commit with each baseline capture.
- Capture the passenger portal at 1440px, 1280px, 1024px, 768px, 390px, and 320px. Include dark/light themes and Sinhala/English.
- Capture the admin bus, fare, account, and data-tool views at desktop and phone widths.
- Measure page-level horizontal overflow, visible search position, content obscured by fixed navigation, filter-dialog fit, keyboard focus, and first useful bus discovery.
- Ask 3–5 passengers to find a named destination and departure, then check a fare. Ask 2–3 staff users to locate and update a schedule in a safe test setup. Record completion, time, mistakes, and confusion.

### P1 — Improve passenger search reach and scanning

- Test placing or repeating the destination search closer to the first viewport while retaining the useful live next-bus information.
- Compare four route cards with a more compact or user-selected route summary. Keep the route shortcuts if they improve actual task completion.
- Ensure filter activation and applied-filter state are visible without reopening the dialog; allow each active filter to be removed directly where space permits.
- Review schedule row hierarchy at phone size: departure time and destination first, then route/direction, operator/service, useful note, and booking/contact.
- Verify page size, pagination, direction layout, and search state behave consistently when results are filtered.

### P1 — Make mobile navigation and dialogs dependable

- Validate bottom-navigation safe-area and keyboard behavior on iOS and Android; add enough page-bottom space for fixed navigation.
- Test drawer behavior with keyboard and assistive technology, including focus return to the menu trigger.
- Test filter dialog sizing/scrolling at 320px and landscape; clearly show selected time chips and applied filter state.
- Keep labels readable at 200% zoom and ensure long Sinhala labels wrap rather than clip.

### P1 — Audit staff workflow independently

- Map the bus, fare, account, and backup/import/reset tasks from `admin.php` and `admin.js` on `PWA-dev`.
- Test table navigation and row actions on phones; use labeled stacked records or deliberate horizontal scrolling with a visible cue if needed.
- Make required fields, inline errors, save status, and recoverable failures explicit.
- Distinguish routine save from destructive actions and make the affected data clear before a destructive change.

### P2 — Accessibility, resilience, and finish

- Add explicit `:focus-visible` styles for links, buttons, inputs, selects, navigation, and dialog controls.
- Implement reduced-motion behavior for transitions and animations; do not require movement to understand state.
- Verify color contrast for dark/light modes and service/status colors; pair color with text and icon labels.
- Test keyboard-only use, screen-reader announcement of results/filter changes, browser text zoom, and 320px reflow.
- Test first load and offline/slow network with remote SF Pro and Singlish helper unavailable; retain usable fallback fonts and search.
- Profile representative mid-range phones and tune any expensive effects or redraws that affect scrolling and responsiveness.

## 5. Token reference

Treat these as the current `PWA-dev` starting values. Consolidate duplicates only as part of a deliberate design-system change.

| Semantic role | Current value | Intended use / review |
|---|---|---|
| Dark page | `#0f0a1a` | Main dark-mode canvas |
| Dark surface | `#171026` | Cards and navigation surfaces |
| Raised surface | `#211736`, `#2c1e47` | Hover/active surface levels |
| Primary violet | `#7c3aed` | Main action and selected control |
| Bright violet | `#a855f7` | Accent text/highlights; check contrast for small text |
| Violet hover | `#6d28d9` | Primary action hover |
| Dark primary text | `#f8f6ff` | Main text on dark surfaces |
| Dark muted text | `#b8add4`, `#8b7eb0` | Supporting text; check contrast |
| Light page | `#f4f0fc` | Main light-mode canvas |
| Light primary text | `#1e1336` | Main text in light mode |
| Light muted text | `#5b4b7a`, `#7b6c99` | Supporting text; check contrast |
| Service colors | red/cyan/green/slate/amber/violet | Service/operator/status data; always pair with labels/icons |
| Radius | 8, 14, 20, 28px | Control, card, panel, and large container roles |
| Spacing | Existing project values | Normalize to a 4/8px rhythm in a future system pass |

## 6. Screen review checklist

### Hierarchy and content

- Can a passenger identify the next useful bus and reach search quickly?
- Are time, destination, direction, route, operator, and service type distinguishable at a glance?
- Do long Sinhala and English strings wrap without clipping or hiding controls?
- Are route counts and current selection clear?

### Mobile and desktop behavior

- Does the central content remain readable with the desktop sidebar and ad rails present?
- Does every view work at 320px without page-level horizontal scrolling?
- Does fixed navigation avoid covering results, pagination, form actions, or the software keyboard?
- Are cards and filters still usable in landscape and at 200% text zoom?

### Interaction and accessibility

- Is every control keyboard and touch accessible with visible focus?
- Can a screen-reader user identify the drawer, tabs, filter dialog, and updated result count?
- Are modal focus, Escape/close, and focus return behaviors correct?
- Are selected, loading, offline, empty, success, and error states explicit?
- Do reduced-motion preferences work and are contrast and touch targets sufficient?

### Performance and resilience

- Does the timetable load and scroll smoothly on a representative phone?
- Does the core search work if remote fonts or the Singlish helper fail?
- Is offline status understandable, and are cached data/freshness states clear?

## 7. Working agreement and acceptance baseline

For each proposed improvement, record the user/task, evidence, affected screen and viewport, expected behavior, acceptance criteria, and before/after screenshots. Change one task path at a time and re-run the same test task after implementation. Update this guide when the `PWA-dev` design language or shipped behavior changes.

Suggested acceptance criteria for future UI work:

- The captured branch/commit is `PWA-dev` and screenshots match the checked-out version.
- No page-level horizontal overflow at 320px, 390px, 768px, 1024px, 1280px, or 1440px.
- A passenger can reach search quickly and identify departure time, destination, and route without opening several unrelated controls.
- Fixed navigation does not cover content, and the filter dialog is usable with touch, keyboard, and assistive technology.
- Sinhala and English content remain readable in dark and light modes.
- Staff tasks are separately validated against the current admin UI.

## 8. Review run record

- Branch checked out: `PWA-dev` tracking `origin/PWA-dev`.
- Runtime: PHP 8.5.8 with `pdo_sqlite` and `sqlite3` available.
- Server: `php -S 127.0.0.1:8001` (fresh port used to avoid the previous origin's service-worker cache).
- Public portal returned HTTP 200 and showed 253 bus trips, 136 fare stages, and 56 booking records.
- Rendered the `PWA-dev` mobile/tablet layout at a 693px browser viewport; verified the purple compact layout, bottom navigation, next-bus strip, route cards, collapsed comparison, categories, search, and results.
- Opened and closed the filter dialog; the time chips and direction/service/operator/sort controls rendered.
- Desktop layout and the branch's admin workflows still need their own viewport-by-viewport visual and task review; this is noted in the baseline plan rather than claimed as completed.


## 9. Implementation progress on `dev/ui-ux`

The redesign branch starts from `PWA-dev` commit `e4b563f`. It keeps the purple brand and adds a light default, charcoal dark palette, local Noto Sans for Latin text paired with the existing AFSandarenu Sinhala font, a refreshed EMB Buses logo/icon set, and installable PWA icons. Search is placed before timetable content; a mobile direction selector and four-item bottom navigation support phone use. An inline first-use invitation opens a short guide and can be dismissed. The public URL preserves search, tab, direction, service, operator, and sort state.

The public API provides a versioned bus and fare snapshot. The browser stores the last successful snapshot in IndexedDB and uses it for local bus and fare searches when API requests fail. The status chip reports when the local copy was saved. The service worker has an application-scoped cache, avoids caching staff endpoints, and prompts users to reload when an updated worker is ready. PWA install and update behavior still need device-level validation.

The staff login shares the theme and local typography. The authenticated admin workspace now uses a two-column metric grid on phones, keeps the Sinhala input helper inside the bus search field on desktop, gives wide tables a keyboard-scrollable region and phone hint, names icon actions/dialogs for assistive technology, and exposes its section navigation as keyboard-operable tabs. Bus and fare creation/edit dialogs, staff account dialogs, and the caption dialog have an explicit first-focus target. Destructive bus and account actions use an accessible confirmation dialog; password reset uses a separately named field and clear context.

### Verified in the local browser

- Local PHP server at `http://127.0.0.1:8001/` returns HTTP 200. PHP exposes 253 bus trips and 136 fare records in the public snapshot endpoint.
- Passenger home was reviewed at 320px and 1440px; the 320px document width stayed at 320px, and the desktop document width stayed at 1440px. A 390px fare view also had no page-level overflow. The PWA-dev 693px baseline was separately reviewed above.
- Light and dark themes render with the purple accent. The dark theme updates the browser theme-color meta value.
- Search filters opened and closed; closing returned focus to the filter trigger. Applying “To Embilipitiya” returned 108 results and preserved `direction=to_embilipitiya` in the URL.
- The mobile drawer opened and closed with Escape. The fare bottom-navigation item changed to the fare view, and timetable-only route cards/tabs are hidden in that view.
- Staff login was inspected at 390px and had no page-level horizontal overflow. The authenticated admin dashboard was reviewed at phone and desktop widths; bus, fare, tools, and account panels plus modal/editor layouts were inspected. Keyboard tab navigation across the admin tabs was verified.
- Admin dashboard was checked at 390px and 1280px. At phone width the summary cards use two columns, and the wide schedule table stays inside a keyboard-focusable horizontal scroll region. The bus editor was inspected at phone width; it uses a full-height scrollable sheet.
- JavaScript/PHP syntax checks and `git diff --check` pass. The snapshot endpoint returns the expected record counts.
- Sinhala uses AFSandarenu Regular (declared as a static 400 face so browser-synthesized bold works), scaled to 120% with a 1.6 line-height; Latin uses locally bundled Noto Sans. Both faces load in the browser. The Singlish helper is pinned locally at v1.3.5 under its MIT license to avoid remote startup requests.
- The filter dialog closes with Escape and returns focus to its trigger. The mobile drawer also closes with Escape. These checks do not replace screen-reader or device testing.
- The Singlish speed popup is a compact three-stop slider with labeled detents; the native range step prevents intermediate values and exposes its current speed to assistive technology. The refreshed desktop at 1280px rendered without layout breakage, and a 390px dark-mode view retained its responsive layout. Recheck slider movement, bilingual text, and popup contrast in both themes after this latest adjustment.
- The Chrome endless-loading issue was reproduced from the supplied screenshot, traced to the observer loop, and fixed. A clean Chrome load at `http://localhost:8001/` now updates the clock and renders the live bus data: 253 total trips, 145 departures, 108 arrivals, populated route counts, and schedule cards. The updated speed popup also exposes a labeled three-step slider in Chrome.
- On a disposable copy of the SQLite database, a temporary schedule was created through the admin form, found through admin search, and removed through the custom confirmation dialog. The dialog named the schedule, Escape/cancel behavior had been separately verified, success feedback appeared, and the record count returned to its original 253. The production working database was not used for this write-flow test.
- Admin custom confirm and password-reset dialogs were inspected in English and Sinhala; destructive-action context was visible, Escape cancelled safely, and focus returned to the initiating action. Password reset was opened and cancelled without changing credentials.
- Automated browser observations initially showed the bus editor trigger retaining focus just after opening. Dialog focus now moves synchronously to the declared initial field with a frame fallback, but successful focus placement has not been confirmed consistently; keep this as an open regression until verified with a keyboard and screen reader.

### Remaining verification and release tasks

1. Run the bus modal focus regression after refreshing cached assets and verify each fare, staff, and caption form receives its intended initial focus in both languages.
2. With the service worker controlling a fresh page, test offline cache markers, filters, page counts, fare search, and calculator results against online API data. Also verify no-snapshot and failed-refresh states.
3. Exercise the first-use guide, English/Sinhala switching, 200% text zoom, 320px landscape, 768px/1024px/1280px layouts, keyboard-only navigation, reduced motion, and representative screen readers.
4. Measure contrast ratios for text, focus outlines, status/service colors, and controls in both themes against WCAG 2.2 AA. Visual review alone does not establish conformance.
5. Verify PWA install/update and offline behavior on supported mobile browsers, including safe areas, home-screen icons, and update prompts.
6. Set canonical URL, sitemap, and production Open Graph metadata only after confirming the deployed public origin. The repository remote is not assumed to be the production website.

### Design and accessibility references

- [W3C Web Content Accessibility Guidelines 2.2](https://www.w3.org/TR/WCAG22/) — use the AA criteria for contrast, resize/reflow, focus visibility, semantics, and target sizing; verify the actual rendered controls.
- [web.dev: Progressive Web Apps](https://web.dev/learn/pwa/progressive-web-apps) — use as the implementation guide for installability and resilient offline experiences.
- Keep the design review task-based: identify user intent, reduce competing choices, expose state and recovery, and re-test the same journey at each target viewport. Treat visual similarity to another product as inspiration, not as an acceptance criterion.


## EMB BUSES 2.0 revamp

The current redesign extends the `dev/ui-ux-2` passenger and staff interface. The desktop passenger shell has labeled, collapsible navigation; the mobile home provides discovery actions and a separate timetable view. Trip details use a desktop drawer or mobile bottom sheet. Saved trips, saved routes and recent searches remain on the device. Shared links identify a trip through the public read API, with offline snapshot fallback. Times are scheduled, and inbound records are labeled as travelling towards Embilipitiya rather than asserting an arrival time.

The admin workspace retains the existing APIs and role protections while presenting personal settings and staff accounts in separate sections. The station hero is a locally served generated illustration; `revamp.css` and `revamp.js` contain the new interface layer and are cached by the service worker.
