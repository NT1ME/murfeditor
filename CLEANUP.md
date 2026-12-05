# Cleanup list

A running list of what to tidy, and why, so the app stays maintainable as it
grows. Nothing here is a bug; the app works. This is about making the next
change cheaper and safer. Add to it whenever something makes you wince.
Delete an item when it's done (the commit message is the record).

See `ARCHITECTURE.md` for how the code is laid out today.

## How to work through it

- **One item per commit.** No cleanup mixed with feature work, so any commit
  can be reverted alone.
- **Behaviour must not change.** `npm run check` (lint + headless tests) must
  be green before and after.
- **Hardware stays the judge.** The MuRF's quirks (Halt, SysEx wedging, CC9
  settle time) aren't visible to tests. Anything touching the send path gets
  a real-box check before it reaches `main`.

## Done

- Tests in the repo (`tests/`), `npm test`, and CI on every push.
- Linter across all scripts (`npm run lint`), in CI; undefined names, unused
  code and swallowed errors now fail the build.
- `index.html` split: markup only, `css/app.css`, and 24 `js/*.js` files
  (classic scripts, one global scope, load order in `index.html`).
- Oversized functions split into named parts: `initClock` (project code moved
  to `project.js`), `initPatternToolbar` (9 groups), `initPlaylist`,
  `initMapExternal`. The `window._…` function hand-offs are gone.
- Transport and Cmd shortcuts are tables with a test per entry; keyboard-driven
  pattern editing is covered end to end.
- All `localStorage` through `storage.js`; failed saves are reported.
- One send path: everything to the selected output goes through `midiSend`.
- Removed all 37 `typeof x === 'function'` guards, dead functions, an
  unreachable import block and a duplicate shortcut handler.
- No empty `catch` blocks left; each remaining one says why.
- Named constants in `constants.js`; the repeated note-pulse code is one `pulseNote`.
- Long history-style comments rewritten as short "why" notes (the biggest ones; trim the rest as you touch each file).
- README split: a short front page plus seven focused manuals in `docs/`; links checked.
- Build stamp in the status bar (`npm run stamp` before shipping); project files carry a
  version and say so when opened by an older app.
- ES modules: `index.html` loads `js/main.js`; every file imports what it uses
  and exports what others need; lint checks each file as a strict module.
- Shared "busy" flags moved into `state.busy`.
- Pending MIDI work (Set chain, dump queue, end of Send state) runs in job
  groups (`timers.js`) that a Halt cancels together. This fixed a real hazard:
  a Halt during those let a late Program Change / SysEx reach a halted MuRF.
- Shortcut tests check real effects; that found and fixed Cmd+letter leaking
  into the single-letter shortcuts (Cmd+B toggled Bypass in a number box).
- `ARCHITECTURE.md`: file map, tick and send flow, MuRF quirks, "where to start".

## Next (optional; nothing here is urgent)

### 1. Finish the shortcut table
The transport and Cmd shortcuts are tables with a test per entry, and the rest
of the keyboard handler runs as named steps. The single-key pattern shortcuts
could move into the same `{ when, run, help }` shape, which would let the
manual and the `?` overlay be generated from the `help` text so they can't
drift apart (they have before: Cmd+Tab, `?` hold vs toggle, Step-mode key).

### 2. Small things
- `applyProject` (~100 lines) could become a list of load steps.
- The Sequencer grid isn't saved with the project. That's a feature decision
  (save it, or say so in the UI), not a cleanup.
- Division feedback to the device is only worth doing if the Max device grows a
  display.
- Release habit: tag a release (`git tag v0.x`) once something is confirmed on
  the real box.

## Considered and deliberately not done

Doing these would add churn without making the app easier to change:

- **Tick subscribers instead of direct calls.** The clock calls two listeners by
  name. At this size that is clearer than a registry.
- **Reformatting everything with Prettier.** It would add ~1,400 lines of churn
  by expanding compact one-liners; the code is already consistently formatted.
- **Moving the 63 inline `style` attributes into the stylesheet.** Mostly
  one-off layout tweaks, and two are toggled with `display:none` from script,
  so moving them risks breaking show/hide for a cosmetic gain.
- **Caching `getElementById` lookups and renaming for consistency.** No
  measurable benefit; renaming across 25 files risks mistakes.

## Parking lot

Add new ideas here as they come up; sort them into the lists above later.

-
