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
  to `project.js`), `initPatternToolbar` (9 groups).
- All `localStorage` through `storage.js`; failed saves are reported.
- One send path: everything to the selected output goes through `midiSend`.
- Removed all 37 `typeof x === 'function'` guards, dead functions, an
  unreachable import block and a duplicate shortcut handler.
- No empty `catch` blocks left; each remaining one says why.
- Named constants in `constants.js`; the repeated note-pulse code is one `pulseNote`.
- Long history-style comments rewritten as short "why" notes (the biggest ones; trim the rest as you touch each file).
- `ARCHITECTURE.md`: file map, tick and send flow, MuRF quirks, "where to start".

## Next, in priority order

### 1. Shortcut tests, then a shortcut table
`shortcuts.js` is one ~500-line `if` chain in a single `keydown` handler where
order matters (early `return`s, shared locals like `k`, `tag`, `textField`).
There are also 12 `keydown` listeners across the files. First write a test per
shortcut (press the key in a known context, assert the state change); only
then convert to a table `{ key, mods, context, action, help }` dispatched in
one place. The README shortcut tables and the `?` overlay can then be
generated from the same data. They have drifted before (Cmd+Tab, `?` hold vs
toggle, Step-mode key), and a duplicate Cmd+O handler had been dead for a
while. Do not restructure it without the tests.

### 2. Two more oversized functions
`initShortcuts` (see above), `initKeyboard` (~170 lines), `initPlaylist`
(~160), `initStack` (~110), `initMainControls` (~110). Same method as the
toolbar split: cut at statement boundaries into named `init…` groups; lint
will flag any local the pieces shared.

### 3. Real ES modules
The classic-script split gave the structure but not isolation: any file can
still call or overwrite anything. Move to `<script type="module">` with
explicit `import`/`export`, one file at a time starting with leaf files
(`storage`, `midi-io`, `output`). `state` becomes an import. Expect to touch
the tests (they currently reach into globals such as `state`, `clockPlay`).

### 4. Tick subscribers instead of direct calls
`clockTick()` calls `playlistOnTick()` and `seqOnTick()` by name, and several
files call each other's UI refreshers directly. A tiny registry
(`clock.onTick(fn)`, `onStart`, `onStop`) removes the clock's knowledge of who
listens, and makes adding a listener a one-line change.

### 5. Name the remaining magic numbers
The named timing constants are in `constants.js`. Still bare: `96`/`24` ticks
per bar/quarter (used in many places), the `160`/`220`/`140` ms UI and panic
delays, and `trimmed.length + 50` in `sendSysex`. Add `TICKS_PER_QUARTER`/
`TICKS_PER_BAR` and replace the literals one file at a time.

### 6. One scheduler for timers
23 `setTimeout` and 2 `setInterval` calls with no shared owner. Anything that
can be pending when you press Stop, Reset or load a project (held division,
staggered panel sends, dump queue, watchdog) should register with one
scheduler that can cancel everything at once. Removes a class of "something
fired after I stopped" bugs.

### 7. Stop looking elements up by id everywhere
381 `getElementById` calls. Cache the frequent ones once and use event
delegation for repeated buttons. 63 inline `style="..."` attributes in
`index.html` belong in `css/app.css`.

### 8. Comments: explain why, move history out
Some comments still carry debugging history ("this used to ... until we
found ..."). That belongs in commit messages. Keep comments that say *why the
code is the way it is*, especially MuRF quirks (those are collected in
`ARCHITECTURE.md`). Trim as you touch each file.

### 9. Consistent naming
Mix of `btnXxx`, `xxxBtn`, `seqXxx`, `sequencerXxx`, `clipXxx`/`plClip`.
Pick one convention per kind (element ids, state keys, functions) and apply it
mechanically in one commit. Do it after the module move, not before.

### 10. Format
Add Prettier with a committed config, run in CI. Do the reformat as its own
commit so it doesn't bury real diffs.

## Product hygiene

- **Version the project file.** Project JSON has `v: 2` but no migration path;
  add a `migrate(project)` that upgrades older shapes on load.
- **Build stamp.** Show version + commit in the footer so "did the deploy
  land / is my browser cached" is answerable at a glance.
- **Persist the Sequencer grid.** It isn't saved with the project. Save it, or
  say so in the UI. Today it's only documented.
- **Split the README.** ~1,200 lines. Keep a short README (what it is, quick
  start, links) and move the reference into `docs/`. The tutorial already
  stands alone.
- **Release habit.** Tag a release when something is known-good on the real
  box (`git tag v0.x`), keep a short `CHANGELOG.md`, and keep `main` for good
  states with work on branches. Right now `main` is both the live app and the
  work queue.
- **Optional: division feedback to the device.** Only worth doing if the Max
  device grows a display.

## Parking lot

Add new ideas here as they come up; sort them into the lists above later.

-
