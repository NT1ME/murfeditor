# Sequencer page

_Part of the [manual](../README.md)._

## Sequencer

An 8-band × up-to-64-step grid for programming Trigger, Sustain, and Mute
note data ahead of time instead of playing it live on Keyboard/Stack, plus
CC automation lanes for the Main tab's continuous controls. It runs on the
same shared app clock as everything else, so it can play alongside the
Playlist, or you can just press its own Play/Stop.

**The grid uses the same note vocabulary as Keyboard/Stack** — Trigger,
Sustain, and Mute each send the same per-band MIDI notes those pages use
(see the [MIDI reference table](midi-and-mapping.md#midi-reference)), plus the shared Step row (Note 108).
Programming a band in the Sequencer and playing it by hand on Keyboard are
two ways of sending the exact same messages, not two different systems.

**Important — this is not saved with your project yet.** Unlike the
Pattern grid, the Playlist, and your clip/pattern libraries, whatever
you build in the Sequencer grid lives only in memory: it is not written
into Save Project's JSON file and does not survive a page reload. If you
want to keep something you built here, arm Rec (below) and play it once —
the resulting clip *does* save and load normally, the same as any other
recorded take.

### Views and placement

- **View: Trigger/Sustain** — click a step to place a Trigger (a short,
  fixed ~30ms pulse). Switch Place to **Sustain**, click a start step, then
  shift-click an end step in the same band to draw a held block instead.
  Clicking an existing Trigger or Sustain block removes it. A band can't
  hold a Trigger and a Sustain block on the same step — placing one where
  the other already sits is blocked with a status message.
- **View: Mute** — the Place toggle hides itself here, since Mute only has
  one placement shape: click a start step, then shift-click an end step to
  draw a Mute block, the same click-drag-shift gesture as a Sustain block.
  Mute is intentionally independent of Trigger/Sustain — it never blocks or
  gets blocked by them, since it's meant to ride on top of an
  already-playing pattern rather than take a band over the way Trigger and
  Sustain do.
- **Step row** — one shared row at the bottom of the grid, independent of
  the 8 bands, for placing the pattern's own Step pulse (Note 108) on the
  timeline.
- **Option+click** an existing Sustain or Mute block to focus it (shown
  with a highlighted outline) without removing it, then **Option+Left /
  Option+Right** grows or shrinks that block by one grid step from
  whichever end doesn't collide with something else on the same band.
  Shrinking stops at a one-step minimum; growing into another block or a
  Trigger pulse is blocked the same way initial placement is.

| Action | Mouse/key |
|--------|-----------|
| Place a Trigger, or draw a Sustain/Mute block | Click a start step, shift-click an end step for a block |
| Remove a Trigger or an existing block | Click it |
| Focus a block for resizing | Option+click it |
| Resize the focused block | Option+Left / Option+Right |
| Type an exact CC lane value | Shift-click a lane cell |

### Division and Snap

The **Division** dropdown sets how many grid columns make up a step, from
64th-note triplet up through a whole note (straight/dotted/triplet for each
of 7 base note values), plus a **Free (1 tick)** option for raw MIDI-tick
placement. **Snap** (on by default) forces every click to land on the
selected division's grid; turning it off places at 1-tick resolution
regardless of which division is selected, without needing to switch the
dropdown to Free and back.

Everything you've already placed is stored by its actual tick position, not
by which column it happened to be under — so changing Division or toggling
Snap only changes the grid's resolution going forward, it never shifts
content you already placed.

### CC lanes

**+ CC Lane** adds a row below the 8 bands for sequencing one of the Main
tab's continuous controls (Drive, Output, Mix, Envelope, Envelope Scale, or
any of the 8 Filter Levels) directly on the timeline. Each lane has its own
target-control dropdown. A plain click on a lane cell sets a default value
at that tick; shift-click prompts you to type an exact 0–127 value, and a
blank entry clears that point. A lane only sends something on ticks where
you've actually placed a point — there's no drawn ramp/curve between points,
just sparse per-tick values, by design.

### Transport and recording

**Play** starts the shared app clock if it isn't already running (same as
pressing Play anywhere else) and begins reading the grid; **Stop** halts
just the Sequencer's own output and releases any currently-held Sustain or
Mute notes cleanly. **Rec**, next to Play/Stop, arms or punches out the
exact same clip recorder the header's Rec button and Backslash shortcut
use — arm it, then press Play, and the Sequencer's own Trigger/Sustain/
Mute notes and CC lane sends get captured into a take through the normal
recording pipeline, exactly as if you'd played them by hand. Punch out
(press Rec again, or Backslash) to finalize it, then save it like any
other clip on the Clips page.

Stopping the clock from anywhere else in the app (Stop Clock, Pause All,
Reset All, Reset Lists) also stops the Sequencer and releases any held
notes — you don't need to remember to press the Sequencer's own Stop
first. This matters in particular for Set Chain: a SysEx pattern dump
physically transmitting over MIDI can't tolerate anything else landing in
the middle of it without risking the MuRF's receiver outright (see
[MIDI safety](safety.md)) — the Sequencer automatically holds off sending
anything for the short window a dump is in flight, so it's safe to leave
running, but if you're not actively using it during a chain, pressing Stop
on it first is still the simplest way to keep the two features from
overlapping at all.

### Clear All

Wipes every band's Trigger/Sustain/Mute content, the Step row, and every CC
lane's points — the lanes themselves stay, just emptied.

---
