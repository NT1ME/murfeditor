# Log, MIDI, mapping and the MIDI reference

_Part of the [manual](../README.md)._

## Log

The Log page exists so you can see exactly what the app actually sent,
without needing an external MIDI monitor. It deliberately shows only the
messages that matter for figuring out what happened: Program Change,
Control Change (with a friendly label for the ones you're most likely to
care about — Division, the Halt-related filter levels, Clock Sync, Pattern
Reset), SysEx dumps (shown as which slot they targeted rather than raw
hex), and Start/Stop/Continue.

Clock ticks and note on/off messages are left out entirely, and not just
filtered out afterward — they're sent through a separate, more
time-sensitive path in the app that never reaches this log in the first
place, precisely so this page stays short enough to actually read and copy
during troubleshooting, instead of being buried in hundreds of clock
messages per second.

**Copy** copies every visible entry, timestamp and all, to your clipboard
as plain text — handy for pasting a session's worth of activity somewhere
else for review. **Clear** empties the log.

---

## MIDI

This page is for connecting an external MIDI controller (a Twister-style
knob box, a pad controller, a keyboard) to the app itself — separate from
the MuRF output connection in the header, and separate from the header's
digit-key **Map** mode described below, which binds digits 1–0 to buttons
for your own use, not an external device.

**Map External** (header button, active on every tab) is how you actually
learn a mapping: click it, then click any slider or button in the app, then
move a knob or press a button on your controller. That one input is now
bound to that one app control. Click Map External again to leave learn
mode.

- A **slider** mapping learns in absolute mode by default (the controller's
  position maps directly to the slider's value) and immediately shows a
  small toast letting you switch it to **relative** mode instead, with a
  configurable step size — useful for an endless encoder that doesn't have
  a fixed physical position to match against the app's current value.
- A **toggle button** mapping fires on/off based on whether the incoming
  value is above or below 64.
- A **plain action button** mapping (Send, Set Chain, Play, etc.) fires
  once per press — specifically on the rising edge of the incoming value,
  so a Twister-style button in momentary/Hold mode works correctly and a
  Toggle-mode button only fires on the press that turns it on, not the one
  that turns it off.

- The **Division** dropdown can be learned too (click it while Map External
  is on). The mapping is absolute and takes a CC, not a note: the CC's
  value picks the division, using the same ranges the MuRF itself uses. The
  dropdown, the CC9 sent to the box, and any take being recorded all follow,
  exactly as if you'd picked it by hand. Sending a value that lands in the
  division that's already current does nothing.

| Division | CC value | Range | Division | CC value | Range |
|----------|----------|-------|----------|----------|-------|
| 4 bars | 3 | 0-6 | quarter | 67 | 65-70 |
| 3 bars | 9 | 7-12 | dotted 8th | 73 | 71-76 |
| 2 bars | 16 | 13-19 | quarter triplet | 80 | 77-83 |
| dotted whole | 22 | 20-25 | 8th | 86 | 84-89 |
| whole | 29 | 26-32 | dotted 16th | 93 | 90-96 |
| dotted half | 35 | 33-38 | 16th | 99 | 97-102 |
| whole triplet | 41 | 39-44 | dotted 32nd | 105 | 103-108 |
| half | 48 | 45-51 | 32nd | 112 | 109-115 |
| dotted quarter | 54 | 52-57 | dotted 64th | 118 | 116-121 |
| half triplet | 61 | 58-64 | 64th | 124 | 122-127 |

**Driving Division from Ableton.** Turn on Track for the IAC Driver output
in Live's MIDI preferences (Sync is already on for the clock), route a MIDI
track to it on a channel you aren't using for anything else, then in the app
turn on Map External, click the Division dropdown, and send any CC from that
track. It learns the port, channel, and CC number you sent. After that,
every CC with that number on that channel sets the division from its value.
Keep notes in the Mute, Trigger, and Sustain ranges off that track: Track
passes them straight through to the bands.

**Held until it's safe.** A Division that arrives this way moves the
dropdown right away, but the CC9 itself goes out only when it can do
something: the clock is running, the MuRF isn't halted, no pattern dump or
Set chain is in flight, and the clock has been ticking for about 200 ms
(CC9 doesn't take hold before that). Until then the status bar says
`Division … held - <reason>`, and the CC9 goes out once, by itself, as soon
as the reason clears. If several CCs arrive while it's held, only the latest
is sent. Picking a division by hand in the dropdown sends immediately and
cancels anything held. Reset All and loading a project drop a held change.
A take being recorded captures the CC9 when it's actually sent.

**Input ports** — checking **Track** on a port is the only thing you need
for mapping to work from it; it also passes that port's Mute/Trigger/
Sustain notes straight through to the Keyboard/Stack engine automatically,
using the app's fixed note ranges, with no separate per-note learn step —
a QuNexus-style controller preset in the right octaves just works. **Sync**
(input) makes the app follow that port's MIDI clock — see below.
**Remote** (input) is reserved for later two-way control-surface work and
doesn't do anything yet.

**Output ports** — **Track** is the port the app actually sends
patterns/CC/Program Change/clock to; it's the same checkbox as the port
picker in the header; they stay in sync with each other. **Remote**
(output) opts that port in to receive LED-ring/button-color feedback for
anything mapped via Map External — a controller's input and output ports
need to share the same port name (as a Twister-style controller's do) for
feedback to find its way back to the right device. **Sync** (output)
currently just follows Track.

**External mappings** lists every learned mapping, with a clear button per
row, and the absolute/relative/step controls for continuous mappings.
Mappings and port roles are saved with your project (Save/Open Project in
the header) automatically. Independent of that, you can also save, load,
delete, export, and import a whole mapping set as a standalone named
preset right on this page — handy for moving one controller's layout
between projects or machines without a full project file.

### Following an external clock

Check **Sync** on the input port another device's MIDI clock arrives on
(Push, Ableton, a drum machine) and the app stops running its own timer
and ticks in time with that device instead. Its Start/Continue/Stop drive
the app's transport too. The Sequencer and Playlist/Chain keep working
exactly as before — they're just paced by the external clock now. Uncheck
Sync to go back to the internal clock.

On its own, Sync does **not** touch the MuRF. To have the MuRF's own
pattern clock follow along too, turn on **Relay → MuRF** (it appears next
to the BPM box once Sync is on): that arms Clock Sync (CC89) on the MuRF
and forwards each tick to it, so Division still works as a clock divider.
Turning Relay off un-arms CC89 again, so the MuRF isn't left waiting on a
clock that stopped coming.

If the clock stops arriving while the app thinks it's playing (cable
pulled, the other device stopped without sending Stop), the status bar
says so.

Things worth knowing when you set this up:

- **Every device should get clock from exactly one place.** If the app is
  relaying clock to the MuRF, don't also have your DAW send clock straight
  to the same port — the MuRF would get two clock streams at once. Let the
  app do it: it's the only thing that knows when a SysEx pattern dump is
  going out, and it holds clock back for that moment so a tick can't land
  in the middle of a dump (see [MIDI safety](safety.md)).
- **MIDI clock has no channel.** Clock and Start/Stop/Continue go to
  everything listening on that cable, whatever channel each device is set
  to. Channels only separate notes, CC, and Program Change.
- **Same computer as your DAW?** The DAW and the browser need a virtual
  MIDI port between them (on macOS, enable the IAC Driver in Audio MIDI
  Setup), with the DAW sending clock to it and Sync checked on it here.
  Leave Track off on that port unless you actually want the DAW's notes
  played into Keyboard/Stack.
- **Song Position Pointer is ignored.** If your DAW starts playback from
  the middle of a song, the app picks up from its own last position rather
  than jumping to match. Starting from the top lines everything up.

---

## Map and hints

Turn Map on, click any button, then press a digit key 1 through 0 to bind
that digit to that button from then on. The built-in factory shortcuts
described throughout this manual stay active alongside your custom digit
bindings — Stack's 1–8 keys remain the Mute row's notes regardless, they
are not available as Map targets.

Press ? (Shift+/) at any time to see on-screen captions for every visible
shortcut on the current page, and press it again to hide them.

---

## MIDI reference

| Kind | ID | What it does |
|------|----|----|
| SysEx | `F0 04 0A 05 … F7` | A full pattern dump — destination slot, LFO rate, and all eight bands' step data together |
| Program Change | 0–23 | Selects pattern 1–24 |
| CC1 | — | Envelope |
| CC2 | — | Drive |
| CC3 | — | LFO Sweep |
| CC7 | — | Output |
| CC8 | — | Mix |
| CC9 | — | Rate / Division (the same message, sent from two different controls — see [the clock section](controls-and-clock.md#clock-in-plain-language)) |
| CC20–27 | — | Filter Levels 1–8. CC20 doubles as the Halt payload (sent at value 0) |
| CC68 | — | Staccato (inverted: on = 0, off = 127) |
| CC70 | — | Envelope Scale |
| CC85 | — | LFO on/off |
| CC86 | — | Frequency Bass/Mids |
| CC87 | — | Bypass (inverted: on = 0, off = 127) |
| CC89 | — | Clock Sync arm |
| CC90 | — | Pattern Reset (deferred to the next beat if the MuRF is currently clock-synced, instant otherwise) |
| CC102 | — | Sets the device's MIDI channel; always transmitted on channel 1 itself |
| Notes 24–36 | — | Mute bands (note order runs opposite to band number — see [the Keyboard section](performing.md#keyboard)) |
| Notes 48–60 | — | Triggered bands |
| Notes 72–84 | — | Sustain bands |
| Note 65 | — | Pattern/clock reset |
| Note 108 | — | Step |
| 0xFA / 0xFB / 0xFC | — | Start / Continue / Stop |
| 0xF8 | — | Clock tick, 24 per quarter note |

---
