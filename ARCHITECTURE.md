# Architecture

A map of the code: where things live, how they connect, and where to start
for a given change. For how to *use* the app see `README.md` and `docs/`; for the
walkthroughs see `TUTORIAL.md`; for what's planned see `ROADMAP.md`; for
known tidy-ups see `CLEANUP.md`.

## The shape of it

A static web page with no build step. `index.html` is markup only; styles are
in `css/app.css`; behaviour is ES modules in `js/`. `index.html` loads one
module, `js/main.js`, which imports the rest and calls `boot()`. Each file
says what it needs at the top (`import { … } from './x.js'`) and marks what it
offers to others with `export`, so the dependencies are written down rather
than implied. Nothing runs at load except creating the job groups
(`timers.js`) and `boot()`.

Because they are modules, the page has to be served over http(s): GitHub
Pages, or any local web server (`npx serve`, `python3 -m http.server`).
Opening `index.html` straight from disk won't run the scripts.

Runs on GitHub Pages straight from `main`. Needs a browser with Web MIDI
(Chrome/Edge, MIDIWeb on iPad).

```
index.html            markup
css/app.css           all styles
js/*.js               behaviour (below)
tests/                headless browser tests   -> npm test
scripts/lint.js       lint across all js files -> npm run lint
```

## Files

| File | What it owns |
|---|---|
| `main.js` | Entry point: imports every module, exposes them for debugging, calls `boot()`. |
| `debug.js` | Puts every module's exports on `window` (read-only) for the browser console and the tests. |
| `constants.js` | Named timing and note constants, each with why the number is what it is. |
| `timers.js` | Job groups for pending MIDI work (Set chain, dump queue, Send state) that a Halt cancels together. |
| `storage.js` | Every `localStorage` key and the only read/write path (`storageRead`/`storageWrite`). |
| `state.js` | The single `state` object, undo/redo history, session persistence. |
| `midi-io.js` | Web MIDI ports (`initMIDI`, port pickers) and **`midiSend`**, the one function everything is sent through. |
| `midi-log.js` | The Log tab: what was sent, in order. |
| `map-external.js` | Map External: learn a control, bind it to a CC/note, apply incoming messages (`applyRemoteMapping`), saved mapping presets, port roles. |
| `external-clock.js` | Following another device's MIDI clock (Sync role) and the Relay -> MuRF option. |
| `midi-tab.js` | Rendering the MIDI tab (ports, roles, mapping table). |
| `output.js` | Everything the app says to the MuRF: `sendCC`, `sendPC`, notes, SysEx, Halt/Stop/Reset, panic. |
| `pattern-sysex.js` | Building the pattern SysEx dump from the grid. |
| `pattern-grid.js` | The pattern grid: drawing cells, pointer editing, band lengths. |
| `main-controls.js` | The Main tab sliders/toggles/one-shots. |
| `pattern-toolbar.js` | Pattern toolbar: send, zoom, invert/flip, copy/paste bands and patterns, row library, .syx import/export. |
| `performance.js` | Playing from keyboard / stack / computer keys, latch, external note-in. |
| `library.js` | Pattern/panel library, staggered Send panel, factory presets. |
| `tabs-and-focus.js` | Tab switching, keyboard focus helpers, confirm and name modals. |
| `help-and-hints.js` | Digit-key maps, on-screen key hints, help overlay. |
| `clock.js` | **The transport**: divisions, tempo, Play/Stop, tick scheduling, clip recording/playback, Division hold-and-send. |
| `project.js` | Save/open project (merge on open), Send state. |
| `shortcuts.js` | The global `keydown` handler: transport and Cmd shortcuts are tables (`GLOBAL_SHORTCUTS`, `CMD_SHORTCUTS`), the rest run as named steps (`handleTabKey`, `handlePatternKeys`, …). |
| `playlist.js` | Playlist: rows, chains, clip rows, the SysEx dump queue, Set chain. |
| `sequencer.js` | Sequencer tab: the Trigger/Sustain/Mute/CC grid and its playback. |
| `playlist-init.js` | Event wiring for the Playlist page. |
| `version.js` | The build stamp shown in the status bar (written by `npm run stamp`). |
| `boot.js` | `boot()`: calls every `init…()` in order and starts MIDI. |

## How a tick flows

One shared clock drives everything that is time-based. 24 ticks per quarter
note, 96 per bar.

```
internal timer (clock.js startTimer)  ─┐
                                        ├─> clockTick() ─┬─> playlistOnTick()   rows, chains, clip rows
external MIDI clock (external-clock.js) ┘                 ├─> seqOnTick()        Sequencer events
                                                          ├─> fireClipAtTick()   a clip being played
                                                          └─> recording / follow / beat LED
```

* Internal: a `requestAnimationFrame` loop sends timestamped `0xF8` ticks to
  the MuRF (`sendClockAt`) and calls `clockTick()`.
* External: with a port's **Sync** role on, incoming `0xF8/FA/FB/FC` drive
  `clockTick()` instead; the app sends no clock of its own unless **Relay ->
  MuRF** is on.
* Tick 0 never reaches `clockTick()`; only the Sequencer gets a one-off call
  at Start.

## How a message reaches the MuRF

```
caller (sendCC / sendPC / notes / sysex / clock)
        └─> midiSend(bytes, timestamp, quiet)   midi-io.js
                └─> state.output.send(...)       the selected Web MIDI port
```

`midiSend` is the only place that touches `state.output`. It handles a
stalled port, the activity LED and the Log tab. Things sit *around* it because
the MuRF is fragile (see below): `state.clock.sysexBusyUntil` (no clock bytes
during a SysEx dump), `state.clock.halted` (no SysEx/PC while halted), and
`state.busy` (a dump, Set chain or panel send in flight).

Work that finishes later on a timer (Set chain, the dump queue, the end of
Send state) is scheduled through a job group in `timers.js`, never a bare
`setTimeout`. `haltPattern()` cancels every group before it sends the Halt, so
a late Program Change or SysEx can never land on a halted MuRF. Note-offs and
cosmetic timers stay plain `setTimeout` on purpose.

## Where to start

| I want to... | Start here |
|---|---|
| Add a button on the pattern toolbar | `pattern-toolbar.js` (pick the `init…` group), markup in `index.html` |
| Add a keyboard shortcut | `shortcuts.js`: add an entry to `GLOBAL_SHORTCUTS` or `CMD_SHORTCUTS`, add a line to `tests/shortcuts.test.js`, then the shortcut tables in `docs/` and the `?` overlay (`help-and-hints.js`) |
| Change what gets sent for a control | `output.js` (and `midiSend` for the transport) |
| Change timing / clock behaviour | `clock.js` (`clockTick`, `startTimer`, `clockPlay`) |
| Change Division handling | `clock.js` (`requestDivision`, `divisionSendBlocker`), mapping in `map-external.js` |
| Change playlist / chain behaviour | `playlist.js` (`playlistOnTick`, `setChainNow`) |
| Add something to the saved project | `project.js` (`collectProject` and `applyProject`; bump `v`) |
| Persist a new thing | add a key to `storage.js` and use `storageRead`/`storageWrite` |
| Add a Map External target type | `map-external.js` (`isMappableTarget`, `targetKind`, `applyRemoteMapping`) |

## MuRF behaviours the code works around

Hardware facts that are easy to forget and expensive to rediscover:

* **Halt** (CC20 = 0) clears only on a Rate change, Rate CV, or MIDI
  Start/Continue. Sending SysEx or a Program Change **while halted wedges
  MIDI**. Filter CCs 20-27 also halt the pattern.
* A SysEx dump takes real time on the wire. A clock byte landing inside one
  can corrupt it, so clock bytes are held back for `sysexBusyUntil`.
* **CC89** arms Clock Sync. **CC9** divides the clock only when MIDI-synced,
  and only after real ticks have been flowing (~200 ms,
  `DIVISION_LOCK_DELAY_MS`); the app holds a Division change until then
  (`requestDivision`).
* **CC102** sets the MuRF's own MIDI channel; it is accepted on any channel.
* The Tap/Step jack takes TRS: tip = tap, ring = step.

## Tests and checks

```
npm install        once
npm run lint       names, dead code, stray errors across all js files
npm test           headless Chromium against a throwaway local server
npm run check      both
```

`tests/lib.js` provides a fake MIDI output and input so the real code paths
run without hardware. Each `tests/*.test.js` file covers one area (transport,
external clock + relay, Send panel, Division map + hold, clip repeat, project
load, every shortcut, keyboard focus, keyboard-driven pattern editing, Halt
cancelling pending work, a UI smoke sweep). CI runs lint and tests on every push.

What tests can't see is the MuRF itself: anything touching the send path still
needs a check on the real box.

## Conventions

* One concern per file; add new behaviour to the file that owns it.
* New persistent data goes through `storage.js`; new MIDI output goes
  through `midiSend`.
* Comments say **why** (especially hardware reasons), not the history of how
  a bug was found; that belongs in the commit message.
* Import what you use; export only what another file (or a test) needs. Lint
  fails on an undefined name or an unused import.
* A module can't assign another module's variable. Shared, changing state
  lives on the `state` object (for example `state.busy`).
* Pending MIDI work goes through a job group (`timers.js`), so a Halt can
  cancel it.
