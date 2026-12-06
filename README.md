# MF-105M Virtual Controller

**▶ [Open the app](https://nt1me.github.io/murfeditor/)**

This is a single-page Web MIDI editor and live performance controller for the
Moog MIDI MuRF (MF-105M). It runs entirely in the browser and talks to the
hardware over MIDI — there is no connection back the other way. The MuRF
does not report its own state, so everything this app shows you (which
pattern is selected, where the playhead is, whether the clock is synced) is
the app's own best guess based on what it has sent, not a live readout from
the box. Keep that in mind when something looks wrong on screen but sounds
right on the hardware, or vice versa.

The app transmits on MIDI channel 1 by default. Change it from the port
picker in the header.

**Hosting and runtime.** The app is hosted on GitHub Pages and is meant to
run either in the MIDIWeb browser app on iPad, or in any desktop browser
with Web MIDI support. After a new version is deployed, force-quit MIDIWeb
(or hard-refresh a desktop browser tab) before using it again — a plain
refresh is sometimes not enough to pick up the update, and you may see
Import or MIDI connection issues if you skip this step.

**Slots.** The MuRF has 24 pattern slots. Slots **1** and **13** are the
hardware's built-in EQ patterns — static filter curves with no pattern
animation. All the slots this app treats as "editable" for patterns are
**2–12 (labeled Bass)** and **14–24 (labeled Mids)**.

---

---

## What each page is for

| Page | What you do there |
|------|--------------------|
| Main | Program Change (pick a pattern by number), the Bass/Mids frequency switch, LFO on/off, Bypass, Staccato, Clock Sync arming, and the continuous controls: Drive, Output, Mix, Envelope, Envelope Scale, Rate, LFO Sweep, and all eight filter band levels. |
| Pattern | The 8-band × 64-step pattern grid editor. Each band has its own independent length. Sending a pattern always sends the whole thing — slot, LFO rate, and all eight rows — as one SysEx dump. |
| Keyboard | One live performance row at a time, in one of four modes: Triggered, Sustain, Mute, or Step. |
| Stack | Mute, Triggered, and Sustain rows all active simultaneously, plus Step. |
| Clips | Record and play back a take of your performance and transport actions. Loop, Once, or Once + Halt for that take. Tap tempo lives here too. |
| Playlist | Two independent lists that share the same app clock: a pattern chain and a clip list, so you can sequence a whole set of patterns and layer a performance clip on top. |
| Sequencer | An 8-band × up-to-64-step grid for programming Trigger, Sustain, and Mute note data ahead of time, plus CC automation lanes — a clip-producing alternative to playing Keyboard/Stack by hand or chaining patterns. |
| Log | A filtered, readable record of every meaningful MIDI message the app has actually sent, for troubleshooting. |
| MIDI | Lists MIDI input/output ports with Track/Sync/Remote roles, and shows every external-controller mapping made with the header's Map External button. |

---

---

## The manual

| Read this | For |
|---|---|
| [Header, navigation and the clock](docs/controls-and-clock.md) | The header controls (ports, transport, Clock Sync, Send state), keyboard navigation, how the clock and Division work |
| [MIDI safety](docs/safety.md) | What never to send while the MuRF is Halted, and how the app protects you. Read this before using Set chain live |
| [Main and Pattern pages](docs/main-and-pattern.md) | The Main controls, and the 8-band pattern editor with every shortcut |
| [Keyboard and Stack pages](docs/performing.md) | Playing the MuRF live |
| [Clips and Playlist pages](docs/clips-and-playlist.md) | Recording takes, chaining patterns, clip rows, Set chain |
| [Sequencer page](docs/sequencer.md) | Programming Trigger / Sustain / Mute notes and CC lanes ahead of time |
| [Log, MIDI, mapping and the MIDI reference](docs/midi-and-mapping.md) | Ports and roles, following an external clock, Map External, Division from Ableton, the CC and note table |
| [Tutorial](TUTORIAL.md) | Hands-on: edit patterns, record clips, drive Division from Ableton, run the VC on the iPad |

For how the code is organised see [ARCHITECTURE.md](ARCHITECTURE.md).

---

## Fast path

Pick your port. Shift+C to arm Clock Sync. Cmd+. down to a sixteenth note.
Set BPM to 120. Press G to release focus. Shift+Enter to play.

On the Pattern page: G to focus the grid, write your pattern, P to send it.

On Stack: V for Latch, hold your mutes, then play.

For a quick take: Backslash to arm, play, Backslash again to punch out,
Cmd+S to save it, then Play Clip to hear it back.

For a Playlist run: set your row counts, fill them in, Set Chain, then
Play. Option+X rewinds both lists without needing to re-dump.

On the Sequencer page: click steps to place Triggers, flip Place to
Sustain and shift-click to draw a held block, then press its own Play.
Arm its Rec button first if you want to keep what you build as a clip —
the grid itself isn't saved with your project yet.

Save your project whenever the take is worth keeping.

---

---

## Not in this build

Ableton Link, following Song Position Pointer from an external clock,
gamepad mapping, an
overdub-style recording UI, recording the Pattern tab's grid directly into
a clip, drawn CC automation curves in the Sequencer (its lanes are sparse
per-tick values only, not ramps), saving the Sequencer's own grid content
with your project (see the [Sequencer page](docs/sequencer.md) — record it as a clip
instead if you want to keep it), and a true mute-all Playlist row type
(the EQ row types still pass audio through). Several of these are on the
roadmap — see `ROADMAP.md` in this repository for what's currently
planned.

## Developing

The app is a static page: open `index.html` through any local web server, or
use the GitHub Pages deploy. For how the code is laid out and where to start
for a given change see `ARCHITECTURE.md`. `npm install` once, then
`npm run check` runs the linter and the headless tests (`tests/`). Planned
tidy-ups are in `CLEANUP.md`.
