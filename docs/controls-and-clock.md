# Header, navigation and the clock

_Part of the [manual](../README.md)._

## Header

The header is visible on every page.

**MIDI** — connection status, an activity LED, the output port picker, a
refresh button, and the channel selector. Changing the channel updates which
channel the app transmits on going forward, and also sends a one-time CC102
message (see the [MIDI reference table](midi-and-mapping.md#midi-reference)) so the hardware knows to expect
that channel — this CC102 message is always sent on channel 1 itself,
regardless of what channel you're switching to or from, because the MuRF
listens for CC102 on channel 1 specifically.

**Project** — Save Project (Cmd+Shift+S) downloads the current state of the
whole app — pattern editor contents, every panel control, the pattern
library, saved rows, saved clips, the digit map, clock/division settings,
the entire Playlist, and your external MIDI-controller mappings and port
roles — as one JSON file. Open Project (Cmd+Shift+O) loads one back in.

**Send state** — sends the Main page's values to the box, then the current
slot's Program Change, then the pattern, spaced out rather than all at once
(see Send panel in [the Main section](main-and-pattern.md#main) for what's skipped and why). It refuses
to run while the MuRF is Halted or a Set Chain is in progress.

**Opening a project sends nothing to the box.** It only shows you what you
were working on. To put the Main values on the box, press Send panel; to
send those plus the pattern, press Send state.

**Opening a project merges into what you already have.** The pattern
library, saved rows, saved clips, saved lists, digit map, and MIDI mappings
are added to, not swapped out, so things you saved after the project was
written stay. If the same name exists in both and the contents differ, the
project's version wins (it's what you asked to see) and yours is kept as
"<name> (before load)", and the status bar tells you how many it did that
for. The Playlist comes back as you left it (rows, clip rows, bar counts,
loop modes), but with Chain off: turn Chain on and press Set chain again
before you play it. The Sequencer grid isn't part of a project, so it is
left as it is. Auto Send isn't saved or loaded.

**Clock cluster:**

- **Clock** — arms MIDI clock listening and turns Pattern Clock Sync (CC89)
  on. This does not start anything moving by itself; it just tells the MuRF
  to expect a synced clock once one arrives.
- **Play** — sends Start (0xFA). Resets the app's own tick counter to the
  beginning.
- **Cont** — sends Continue (0xFB). Resumes from wherever the app's tick
  counter already was, rather than restarting from step one.
- **Stop Clock** — sends Stop (0xFC) and freezes the app's own clock. This
  does not punch out an in-progress recording by itself.
- **Pause all** — sends Halt, then Stop. See [MIDI safety](safety.md)
  before relying on this mid-performance.
- **Rec** — arms recording if nothing is currently recording, or punches out
  and finalizes the take if one is in progress.
- **Play clip** — plays the currently loaded recorded clip on top of
  whatever pattern is already active.
- **BPM** — 20 to 300, drives the app's internal tick timing. Cmd+[ and
  Cmd+] nudge it down/up by 1 from anywhere in the app.
- **Division** — sets how many MIDI clock ticks equal one MuRF step, sent
  as CC9. The dropdown lists all twenty of the MuRF's divisions, and the
  banks described later in this manual are ten-slot shortcuts into that list. Note that the Main tab's Rate
  slider also sends CC9 — they are two different controls sharing the same
  underlying message, so moving one can make the other's on-screen value
  stale without you having touched it directly.
- **Beat LED** — pulses once per quarter note whenever the app's clock is
  running, whether or not the clock is actually armed to transmit ticks to
  the hardware.
- **EXT / Relay → MuRF** — only visible while the app is following an
  external clock (see "Following an external clock" in [the MIDI section](midi-and-mapping.md)).
  EXT means ticks are coming from another device, not the app's own timer;
  the BPM box goes read-only and shows the tempo it's measuring. Relay →
  MuRF arms Clock Sync (CC89) and forwards that clock on to the MuRF.

**Meters** (all the same width, for a quick at-a-glance read):

- **Sand** — progress through the currently recorded/playing clip (Play
  clip).
- **Blue** — progress through the Playlist's pattern list.
- **Mint** — progress through the Playlist's clip list.

**Reset lists** — rewinds both Playlist lists back to their first row,
clears their row highlights and meters, stops the clock, and flushes a
note-off sweep. It does not re-dump any patterns to the hardware, and it
does not turn off a chain you've already set — you can press Play again
afterward without needing to run Set Chain a second time. If a chain is
currently set, it also re-parks the MuRF on the chain's first row (Program
Change, landing before the Halt that follows it) — this is the one thing
that tells Reset lists apart from Reset all below, which never re-points
the MuRF at a different pattern.

**Transport that hits the box directly:**

- **Pat Reset** — sends CC90 (Pattern Reset). If the MuRF is currently
  clock-synced, the hardware defers this to the next synchronized beat
  rather than applying it the instant it arrives; if the MuRF is unsynced,
  it applies immediately.
- **Halt** — sends CC20 at value 0. This is the button behind everything in
  the [safety page](safety.md) — read that before using it inside a live chain.
- **Step** — sends Note 108 (on, then off). Advances the pattern by one
  step, or freezes/unfreezes the pattern's animation depending on hardware
  mode.
- **Clk Reset** — sends Note 65 (on, then off). Restarts the pattern's
  internal step counter on the next tick, and releases any latched
  performance notes in the app.
- **Reset all** — the general-purpose kill switch: stops the clock, stops
  clip playback, flushes a burst of note-off messages across the
  performance note range, zeroes the app's internal step counter, resets
  every Playlist run-state field back to its start, then halts. Unlike
  Reset Lists, it never sends a Program Change — usable mid-performance
  without getting yanked onto a different pattern, chain set or not. If
  you actually want to start a chain over from row 1, use Reset Lists
  instead.
- **Map** — put the app into mapping mode, then click any button and press
  a digit key 1 through 0 to bind that digit to that button going forward.
- **?** — press it to show on-screen captions naming every visible
  shortcut, and press it again to hide them.

---

## Moving around without a mouse

| Key | What it does |
|-----|----------------|
| Backtick | Move to the next page (Main → Pattern → Keyboard → Stack → Clips → Playlist → Sequencer → Log → MIDI → back to Main) |
| Shift+Backtick | Move to the previous page in that same order |
| Tab | Move focus to the next control on the current page |
| Shift+Tab | Move focus to the previous control |
| Option+Tab | Jump focus to the next labeled section on the page |
| G | Drop keyboard focus out of whatever control you were in, so single-letter shortcuts work again. On the Pattern page, pressing G also moves focus straight into the grid. |
| Enter | Fires whichever button currently has focus, or commits a number box you were typing in. Enter never triggers Play by itself — Play needs Shift+Enter. |
| Escape or U | Collapses the current grid selection down to just the caret position |

If you're actively typing a name into a text field — saving to the pattern
library, a search box, saving a list — single-letter shortcuts are
suspended until you Tab out or click elsewhere, so your typing doesn't
accidentally trigger something.

---

## Clock, in plain language

There are effectively two clocks at play here.

**The app's own clock** ticks 24 times per quarter note, at whatever BPM
you've set. Play starts it running; Stop Clock stops it. The Playlist's
lists and any recorded clips all count against this clock, whether or not
it's actually being transmitted to the hardware.

**The MuRF's clock** only moves once Clock Sync is armed and a Start or
Continue message has actually been sent — from that point on, the app
streams MIDI clock ticks (0xF8) to the hardware. The Division setting is
how many of those ticks equal one MuRF step.

Arming Clock Sync (CC89 on) does not start anything by itself — it only
tells the hardware to expect a synced clock stream once one shows up. Play
is what actually starts the stream. Clock Sync is off by default whenever
the app first opens.

**Division (CC9) only takes hold once the clock has genuinely been ticking
for a moment, not just the instant Continue goes out.** Real-hardware
testing traced a "chain starts on the wrong division" bug to this: sent
while MIDI clock ticks have actually been flowing for a bit, CC9
re-points the MuRF's *MIDI-clock* division; sent within a millisecond of
Continue — before the app's own clock-tick loop has sent a single real
tick yet — it lands on a device that hasn't started receiving clock at
all, and just sets the internal clock's rate instead, which is silently
irrelevant the moment MIDI sync resumes. Logged evidence showed this
exact pattern: Set Chain's Division resend landing 0–1ms after Continue
in every run, including ones that held the right division — and in
those, the real lock had been set moments earlier by hand, over a second
into separate live playback, not by Set Chain's own resend at all. Set
Chain now waits about 200ms after its opening Start before sending its
Division resend, specifically to give real ticks time to flow first — see the
[Playlist section](clips-and-playlist.md#playlist) for where that sits in the full sequence. If
you're ever setting Division by hand outside of Set Chain and want it to
stick for a chain, do it a beat or two into already-running playback, not
right as you start it and not while stopped or halted.

| Control | Key | MIDI |
|---------|-----|------|
| Clock arm | Shift+C | CC89 |
| Play | Shift+Enter | Start (0xFA) |
| Continue | Cmd+Enter | Continue (0xFB) |
| Stop Clock | Shift+Space | Stop (0xFC) |
| Pause all | Option+Space | Halt, then Stop |
| Rec | Backslash | — |
| Play clip | Cmd+Shift+Enter | — |
| Reset lists | Option+X | Stop, note-off sweep, Program Change + Halt if a chain is set |
| Reset all | Option+Z | Stop, note-off sweep, Halt — never a Program Change |
| Pat Reset | Z | CC90 |
| Halt | Shift+X | CC20 = 0 |
| Step | X | Note 108 |
| Clk Reset | C | Note 65 |

### Division banks

Cmd+B cycles through three banks of ten divisions each: Straight → Dotted/
triplet → Custom → back to Straight.

Cmd+1 through Cmd+0 jump directly to a slot in whichever bank is currently
active — Cmd+1 is the slowest division in that bank, Cmd+0 is the fastest.

- **Straight** bank: 4 bars, 3 bars, 2 bars, whole note, half, quarter,
  eighth, sixteenth, thirty-second, sixty-fourth.
- **Dotted/triplet** bank: dotted whole through dotted sixty-fourth, then
  whole-note triplet, half-note triplet, and quarter-note triplet.
- **Custom** bank: starts out as a copy of the Straight bank. Turn Map
  mode on, dial in whatever division you want on the Division control, then
  press Cmd+1 through Cmd+0 to store that division into that slot. Custom
  bank contents are saved with your project.

Cmd+, and Cmd+. step the Division selector by one entry at a time without
opening its dropdown — hold either key down to run through several values
quickly. Plain comma and period (no modifier) are Pattern-page length
commands instead, not Division controls — see [the Pattern section](main-and-pattern.md#pattern).

T, while on the Clips page, is Tap Tempo — it averages your taps into a
BPM value.

---
