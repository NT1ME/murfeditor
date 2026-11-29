# Cleanup list

A running list of what to tidy, and why, so the app stays maintainable as it
grows. Nothing here is a bug. The app works; this is about making the next
change cheaper and safer. Add to it whenever something makes you wince.
Delete an item when it's done, with the commit that did it.

Numbers below are from the code as of this writing (`index.html`: ~7,800
lines, ~310 functions, one file holding CSS, HTML and JS).

## How to work through it

- **One item per commit.** No cleanup mixed with feature work, so any commit
  can be reverted alone.
- **Behaviour must not change.** Before touching anything, keep the headless
  checks (see item 1) green on both sides of the change.
- **Order matters.** Items 1 and 2 first: they make everything after them
  safe. Don't start the module split (item 3) without a test net.
- **Hardware stays the judge.** The MuRF's quirks (Halt, SysEx wedging, CC9
  settle time) aren't visible to tests. Anything touching the send path gets
  a real-box check before it ships.

## Priority 1: safety net (do first)

### 1. Put the tests in the repo
The tests are Playwright scripts that live in a scratch folder and get lost.
Move them into `tests/`, with a fake MIDI port helper shared between them,
and a single `npm test` (or plain `node tests/run.js`) that runs them all.
The ones worth keeping: smoke (Play/Stop/Reset), external clock + relay, Send
panel timing, project load scope (loads, sends nothing), Division mapping
(all 40 range edges) and hold-and-send, clip repeat.

### 2. Run them in CI
A small GitHub Actions workflow that serves the page and runs `tests/` on
every push, so a bad push to `main` (which is the live site) is caught
before the user finds it on stage. Pages deploy should not be gated on it
at first; just make it visible.

### 3. Pull pure logic out so it can be unit-tested without a browser
Things that are plain functions of their input and shouldn't need a page:
`divisionIndexForCC`, `mergeNamed`, clip loop length, tick/time conversion,
band/step math, SysEx pattern encode/decode. Put them somewhere a Node test
can `require` directly.

## Priority 2: structure

### 4. Split the file
CSS, markup and script in one file is the main reason everything feels
heavy. Target layout, loaded as plain ES modules (no bundler needed on
GitHub Pages):

```
index.html            markup only
css/app.css
js/state.js           state object, constants, defaults
js/midi.js            ports, send path, SysEx guard
js/clock.js           transport, external sync, relay, division hold
js/sequencer.js
js/playlist.js        playlist + clips + chains
js/pattern-editor.js  grid, selection, editing, undo
js/storage.js         localStorage + project save/load
js/ui/*.js            tabs, shortcuts, mapping UI, status bar
```
Split by moving code verbatim first, no rewriting. Rewrite only after it
runs from modules.

### 5. Replace `typeof x === 'function'` guards with a tick subscriber list
There are ~36 guards like `if (typeof seqOnTick === 'function')`. They exist
because one section calls into another that may not be defined yet. They hide
typos (a misspelled function silently does nothing) and make call order
unreadable. Use one small registry instead:
`clock.onTick(fn)`, `clock.onStart(fn)`, `clock.onStop(fn)`. Each module
registers itself; `clockTick()` just loops. Same for `unstickPerfUi`,
`updateChainChrome` and the other "maybe present" hooks.

### 6. One MIDI send path
There are ~13 direct `output.send(...)` call sites, plus the wrappers
(`sendCC`, `sendClockAt`, panel/dump senders). The SysEx-busy and halt rules
are enforced in some of them and by convention in others. Make a single
`midiOut` module: every message goes through it, it owns `sysexBusyUntil`,
timestamps, the halted rule, and logging. Callers say what they want; the
module decides whether it's safe. Hold-and-send for Division (already in)
is the first thing that should move into it.

### 7. A shortcut registry instead of 12 keydown listeners
Keyboard handling is spread over 12 `keydown` listeners with their own
"is this a text box / is the grid focused" checks. Make one dispatcher and a
table `{ key, mods, context, action, help }`. Then the `?` overlay, the
README shortcut tables and the dispatcher all come from the same data, so
they can't drift apart (they already did once: Cmd+Tab, `?` hold vs toggle,
Step-mode letter).

### 8. A storage module
`localStorage` is touched from 23 places, with keys like `murf-rows`,
`murf-clips`, `murf-digits`, `murf-pattern-library`, `murf-remote-map-v1`
scattered as string literals. One `storage.js` with named keys, try/catch in
one place, and a version number per key so a format change can migrate old
data instead of discarding it.

### 9. Version the project file
Project JSON has no `version` field, so a future change to the format can't
tell old files from new. Add `version: 1` now, and a `migrate(project)`
function that upgrades older shapes on load.

## Priority 3: smaller tidy-ups

### 10. Name the magic numbers
`200` (division settle), `25` (panel send gap), `250` (SysEx gap after PC),
`300` (dump busy), `96`/`24` (ticks per bar / quarter) etc. Some already have
names (`DIVISION_LOCK_DELAY_MS`, `PANEL_SEND_GAP_MS`); finish the job and
keep them together in `constants.js` with a one-line "why this number".

### 11. Empty `catch` blocks
Six `catch {}` blocks swallow errors silently. Some are legitimate
(localStorage unavailable), but each should say so in a comment, and the
rest should at least `console.warn`. A silent failure in the send path is
the worst place for one.

### 12. One scheduler for timers
23 `setTimeout` and 2 `setInterval` calls with no shared owner. Anything
that can be pending when you press Stop, Reset or load a project (held
division, staggered panel sends, dump queue, watchdog) should register with
one `scheduler` that can cancel everything at once. This removes a whole
class of "something fired after I stopped" bugs.

### 13. Stop looking elements up by id everywhere
384 `getElementById` calls. Cache the handful that are used often
(`const ui = { status, divSelect, ... }` built once) and use event
delegation for repeated buttons. Fewer lookups, and one place that lists
every element the script depends on.

### 14. Inline styles to classes
64 `style="..."` attributes. Move them into the stylesheet so theming and
the narrow-screen layout live in one place.

### 15. Comments: explain why, move history out
Many comments carry debugging history ("this used to ... until we found
..."). That belongs in commit messages. Keep comments that say *why the code
is the way it is*, especially the MuRF quirks. Collect those quirks in one
`docs/murf-notes.md` so they're not rediscovered: Halt only clears via
Rate/MIDI Start, SysEx/PC while halted wedges MIDI, CC9 only divides when
synced and after real ticks, CC89 arming, filter CCs 20-27 also halt, the
Tap/Step jack wiring.

### 16. Consistent naming
Mix of `btnXxx`, `xxxBtn`, `seqXxx`, `sequencerXxx`, `clipXxx`/`plClip`.
Pick one convention per kind (element ids, state keys, functions), apply it
mechanically in one commit.

### 17. Lint and format
Add ESLint (`no-undef` alone would have caught the guard problem above) and
Prettier with a committed config, run in CI. Do the reformat as its own
commit so it doesn't bury real diffs.

## Priority 4: product hygiene

### 18. Build stamp
A visible version + commit in the footer so "did the deploy land / did my
browser cache it" is answerable at a glance. (This came up when the Send
panel looked missing after a push.)

### 19. Persist the Sequencer grid
Sequencer pattern isn't saved with the project. Either save it, or say so
loudly in the UI. Today it's only documented.

### 20. Split the README
It's ~1,200 lines. Keep a short README (what it is, quick start, link list)
and move the reference into `docs/` (reference, shortcuts, MIDI routing,
MuRF notes). The tutorial already stands alone.

### 21. Release habit
Tag a release when something is known-good on the real box
(`git tag v0.x`), keep a short `CHANGELOG.md`, and keep `main` for tagged
good states with work on branches. Right now `main` is both the live app and
the work queue.

### 22. Optional: division feedback to the device
If the Max device should show the current division, send it back on a
second IAC bus. Only worth doing if the device grows a display.

## Parking lot

Add new ideas here as they come up; sort them into the lists above later.

-
