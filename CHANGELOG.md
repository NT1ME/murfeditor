# Changelog

What changed, newest first. The app is deployed from `main` on GitHub Pages;
`npm run stamp` writes the build time and commit shown at the right of the
status bar, so you can tell which version a page is running.

## 2026-12-05 (second release)

- **Safer Halt:** Halt, Pause All, Reset All and Reset Lists now cancel a Set
  chain, dump queue or Send state that is still waiting to send. Before, a
  late Program Change or pattern dump could land on the halted MuRF, which can
  lock up its MIDI input. The status bar says what was cancelled.
- **Shortcut fix:** Cmd + a letter no longer also triggers that letter's own
  shortcut (for example Cmd+B in a number box toggled Bypass, Cmd+P sent the
  pattern as well as opening Print).
- Code is now ES modules with explicit imports and exports; the page must be
  served over http(s) (GitHub Pages or a local server), not opened from disk.

## 2026-12-05

Internal cleanup only; the app should behave exactly as before.

- Link to the live app at the top of the README.

- Code split from one 7,800-line file into `index.html`, `css/app.css` and 25
  files in `js/`; long functions broken into named parts; dead code removed.
- One place for saving (`storage.js`) and one path for sending MIDI (`midiSend`).
- Keyboard handler split into named steps; transport and Cmd shortcuts are tables.
- Tests (`npm test`, 189 checks) and a linter (`npm run lint`) run on every push.
- Manual split into a short README and seven pages in `docs/`; added
  `ARCHITECTURE.md` and `CLEANUP.md`.
- Build stamp in the status bar. Project files now carry a version and say so
  when opened by an older app.

## 2026-11-29

- **Division from Ableton:** Map External can bind the Division dropdown; a CC's
  value picks one of the twenty divisions. The CC9 is held until it can take
  effect (clock running, not halted, no dump going out), then sent once.
- **Send panel** (Main values only) and a spaced-out **Send state**.
- **Opening a project merges** with what you have saved instead of replacing it,
  sends nothing to the MuRF, and no longer loads Auto Send.
- Playlist **clips repeat to fill their row**.
- New `TUTORIAL.md` (pattern editing, clip recording, Division from Ableton).

## 2026-11-20 and 21

- **External Clock Sync:** follow Push / Ableton's MIDI clock, with an optional
  **Relay -> MuRF** that arms Clock Sync and forwards the ticks.
- Manual updated for both.

## 2026-11-15

- Manual brought up to date for the Sequencer and MIDI tabs.

## September 2026

- **Sequencer tab:** Trigger / Sustain / Mute grid, CC lanes, division and zoom,
  Snap, block resizing, Rec-arm.
- **Set chain** made reliable on hardware: Start instead of Continue, wait out a
  recent Halt, timestamped row-advance Program Changes, a fix for the Sequencer
  corrupting chain dumps.
