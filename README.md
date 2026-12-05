# MF-105M Virtual Controller — Operator Manual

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

## Header

The header is visible on every page.

**MIDI** — connection status, an activity LED, the output port picker, a
refresh button, and the channel selector. Changing the channel updates which
channel the app transmits on going forward, and also sends a one-time CC102
message (see the MIDI reference table below) so the hardware knows to expect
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
(see Send panel in the Main section for what's skipped and why). It refuses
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
- **Pause all** — sends Halt, then Stop. See the safety section below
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
  external clock (see "Following an external clock" in the MIDI section).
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
  the safety section below — read that before using it inside a live chain.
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

## MIDI safety: what never to send while the MuRF is Halted

This section exists because of a lot of hard-won, real-hardware debugging,
and it matters more than almost anything else in this manual if you're
using the Playlist/Chain feature.

**The MuRF has no genuine "pause."** Halt is CC20 sent at value 0 —
literally the level control for Filter Band 1, repurposed to freeze the
pattern's playback. It is not a real transport state the hardware
recognizes the way Stop or Continue are. Practically, this means:

- Halt stops the MuRF's pattern engine from advancing, which is why it
  works as a pause in normal use.
- **Halt only ever clears three ways: a Rate change, a Rate CV signal on
  the back panel, or a MIDI Start/Continue message.** It does not clear on
  its own, and it does not clear on a Program Change or a SysEx dump.
- **Sending a SysEx dump or a Program Change to the MuRF while it is
  sitting in this Halted state has reliably broken MIDI communication
  outright**, in repeated, controlled testing — not just "the pattern
  doesn't change," but the device stops responding to further MIDI
  entirely, and getting it talking again requires a physical bypass on the
  hardware itself. This is not a timing-sensitive edge case; it's a
  consistent, repeatable failure whenever anything other than a transport
  message lands during Halt.

**The rule that follows from this: while the MuRF is Halted, never send
anything except Start, Continue, or Stop.** Anything else — a fresh
pattern dump, a Program Change to switch patterns, even routine CC
traffic — needs to wait until the halt has been cleared by one of those
three legitimate methods first.

**What the app does to protect you from this automatically:**

- **Set Chain** always sends a Start message before it does anything
  else, every single time, whether or not the app believes the device is
  currently halted. This is deliberate: the app's own internal "is it
  halted" flag is just in-memory state — it doesn't survive a page reload,
  and there's no way to ask the actual hardware what state it's really in.
  Rather than trust a flag that can silently go stale, Set Chain just
  always clears a halt unconditionally before it dumps anything. Sending
  Start when the device wasn't actually halted is harmless — it's just
  a normal restart — so there's no downside to doing it every time. Start
  rather than Continue specifically: real-hardware testing found a MuRF
  that had been genuinely Halted earlier in the same power-on session,
  even once and even if cleared afterward by hand, could come out of a
  later Set Chain with its park Program Change silently ignored — only a
  full power cycle reliably fixed it. Continue and Start both clear
  genuine Halt, but Continue is the lighter of the two (it resumes from
  wherever the tick counter already was, where Start resets it to zero);
  Start's more thorough reset is the current best guess at why the
  audible Halt cleared either way but something governing Program Change
  acceptance stayed stuck only after Continue.
- **Set Chain also waits out a recent Halt before sending its Start.**
  Even the Continue→Start fix above wasn't reliable on its own — a
  further round of real-hardware testing found the deciding factor was
  how long the Halt had been sitting before Set Chain tried to clear it.
  A gap of roughly 3.6 seconds broke MIDI outright; every gap of 24
  seconds or longer (five separate runs, up to about a minute) came out
  clean. So Set Chain now tracks when the last genuine Halt happened and,
  if it's been less than the configured settle time, waits out the
  remainder — showing "Letting Halt settle before Set Chain…" — before
  sending anything. If no Halt has happened yet this session, this adds
  no delay at all. 24 seconds is the default and the shortest gap
  originally confirmed safe, not necessarily the true minimum — real-
  hardware testing has since found gaps as low as 5 seconds holding up
  cleanly. The **Halt settle** field next to Set Chain on the Playlist
  page (backed by `state.clock.haltSettleMs`) lets you narrow this down
  further on the fly, no console or redeploy needed.
- **Reset Lists**, the only one of the two reset buttons that re-parks a
  chain on its first row, sends that Program Change *before* sending Halt,
  never after — so the re-park always lands on a device that's merely
  stopped, not halted. Reset All never sends a Program Change at all, so
  this doesn't apply to it.

**What you still need to watch for yourself:** anything outside those two
built-in guards. If you manually halt the MuRF (via the Halt button, Pause
All, or a Playlist list ending on "Once + Halt") and then, outside of Set
Chain or Reset Lists, send a Program Change from the Main tab or trigger
another dump — you're back in the dangerous sequence. If you need to
recall a pattern or check something on the hardware after halting it,
un-halt it first with Play or Continue, then do whatever you needed to do.

**A second, separate and less severe quirk:** independent of the Halt
danger above, the MuRF's own internal "am I locked to the clock" indicator
can occasionally drift out of sync with reality even during otherwise
correct playback — you may see its Rate LED read as unsynced (or need two
presses of Pause instead of one to actually stop the pattern) even though
the pattern itself never audibly drifted out of time. This has never been
tied to anything the app sends incorrectly — every message in these cases
has gone out at the exact right time with the exact right content — so
treat it as a known hardware quirk to work around (a second Pause press
usually resolves it) rather than a bug to chase in the software.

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
Playlist section below for where that sits in the full sequence. If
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
commands instead, not Division controls — see the Pattern section.

T, while on the Clips page, is Tap Tempo — it averages your taps into a
BPM value.

---

## Main

**Program / Voicing**

- The Pattern menu sends Program Change 0 through 23 (displayed to you as
  patterns 1 through 24).
- Frequency Bass/Mids toggle — key M — sends CC86.
- LFO On/Off toggle — key L — sends CC85.
- Bypass toggle — key B — sends CC87. This one has inverted logic: turning
  it on in the UI actually transmits value 0, and turning it off transmits
  127.
- Staccato toggle — Shift+S — sends CC68, also inverted the same way as
  Bypass.
- Pattern Clock Sync toggle — Shift+C — sends CC89 (this is the exact same
  control as the header's Clock-arm button).

**Main controls (0–127 continuous)**

Drive is CC2, Output is CC7, Mix is CC8, Envelope is CC1, Envelope Scale is
CC70, Rate is CC9 (shared with the Division control — see the note in the
Clock section above), and LFO Sweep is CC3.

You can either drag the slider or type a value directly into its number
box. With a slider focused, Left/Right arrow keys nudge it; with a number
box focused, Up/Down arrow keys do the same. Hold either down to run
through values continuously.

Tabbing out of a number box only actually sends a message if the value
changed — so just tabbing through the Filter Levels or Rate controls
without editing anything will not trigger a Halt or steal the clock by
accident. Similarly, tabbing away from the Envelope box without changing it
will not write a value into Envelope Scale.

**Send panel**

The button next to Pattern Reset sends every value on this page to the box
in one go, one message every 25 ms (about a quarter of a second in all):
Envelope, Drive, LFO Sweep, Output, Mix, Env Scale, Staccato, LFO on/off,
Freq Bass/Mids, and Bypass. It never fires on its own. Loading a pattern
from the library puts the slider and toggle positions saved with it back
on screen but sends nothing, so use Send panel when you want the box to
match, and skip it when you want the box to keep its own settings.

It leaves out the filter levels (each one also halts the pattern), Rate
(it's the clock division while the MuRF is synced), and Clock Sync (the
clock controls own that one, and the toggle can show "on" when nothing is
actually arming it). It won't run while the MuRF is Halted, while a Set
Chain or dump is going out, or if a dump is still physically transmitting
(it waits that out first).

The app can't read the box, so the screen and the MuRF can disagree after a
load until you send. And once the box has been sent a value, that value
overrides the matching front-panel knob until you physically move the knob.

**Filter levels**

F1 through F8 correspond to CC20 through CC27, one per filter band, each
labeled with its Bass-mode and Mids-mode center frequency. CC20 specifically
doubles as the payload the Halt button sends (a Halt is just CC20 forced to
0), which is why the Filter Levels panel itself is labeled as stopping the
pattern clock — moving any of these eight sliders, not just F1, has that
same clock-stopping side effect on the hardware.

---

## Pattern

Eight bands, up to sixty-four steps each, and every band tracks its own
independent length — Band 3 can be 12 steps long while Band 7 is 40. Every
time you send a pattern, the whole thing goes out together as one SysEx
message: the destination slot, the LFO rate, and all eight bands' data.

### Mouse and touch

Click a cell inside a band's current length to toggle it on or off. Drag to
paint across multiple cells at once. The small handle at the end of a row
grows or shrinks that band's length by dragging it. The Set buttons in the
toolbar change the length of whichever bands are currently selected. The
Fit buttons just change your zoomed-in view of the grid — they never touch
any band's actual data.

### Grid keys (press G first if focus was somewhere else)

| Key | Action |
|-----|--------|
| Up / Down | Move the caret to a different band |
| Shift+Up / Shift+Down | Add or remove a band from the current selection. The last band you added is the first one removed if you reverse direction |
| Left / Right | Move the caret to a different step |
| Shift+Left / Shift+Right | Grow or shrink the selected step range from wherever the selection anchor is |
| Option+Left / Option+Right | Shorten or lengthen the selected band(s) |
| Cmd+arrows | Slide the current selection — bands, steps, or both — without changing its size |
| O | Toggle every currently selected cell on or off. Writing past a band's current end automatically grows that band's length to fit |
| Comma | Shrink the selected bands so they all match the shortest one among them |
| Period | Grow the selected bands so they all match the longest one among them |
| [ / ] | Jump the caret to step 1 or step 64 |
| ; / ' | Jump the caret back or forward 8 steps at a time |
| - / = | Zoom the grid view out or in |
| Escape or U | Collapse the current selection down to just the caret |

### Follow

Shift+F (or the Follow button) toggles the grid between showing your edit
caret/selection and showing a live playhead instead: while Follow is on,
the grid highlights the step the pattern is actually on as the clock runs,
tracking the app's own tick counter the same way the rest of the clock
display does (so it's reading the app's best guess, not a live readout from
the hardware — see the note at the top of this manual). Turning Follow off
returns the grid to showing your caret and selection as normal, picking up
editing right where you left off. While Follow is on, mouse clicks on cells
are ignored, but the keyboard still edits at the hidden caret (O toggles
steps, the arrows still move), so turn Follow off before editing.

### Whole-pattern vs. selection-scoped operations

These four commands are easy to mix up because their names are similar, so
it's worth being precise: **I** and **F** (no modifier) act on the *entire*
pattern regardless of what's selected — I inverts every step in every band,
and F reverses the order of all eight bands top to bottom. **Cmd+Shift+I**
and **Cmd+Shift+F** ("Invert sel" / "Flip sel") act only on your current
selection — Cmd+Shift+I inverts just the selected bands within the selected
step range, and Cmd+Shift+F mirrors just the selected bands against each
other (first selected swaps with last selected, and so on) within that same
step range.

### Pattern commands

| Key | Action |
|-----|--------|
| P | Send the current pattern as a SysEx dump |
| A | Toggle Auto Send (dumps automatically on every edit) |
| N | Toggle Seq Write (turns Auto Send off if it was on) |
| Space | While Seq Write is on: advance the caret one step |
| Q W E R T Y H J | While Seq Write is on: stamp bands 1 through 8 at the caret's current step |
| Cmd+Z / Cmd+Shift+Z | Undo / Redo |
| Cmd+X | Clear every step in every band (lengths are untouched) |
| Cmd+A | Select all bands, or clear the band selection if all are already selected |
| Cmd+I | Init Pattern — resets every band to length 1 with no steps active |
| I | Invert every step in every band (see note above) |
| F | Reverse the order of all eight bands (see note above) |
| Cmd+Shift+I | Invert only the selected bands within the selected step range |
| Cmd+Shift+F | Mirror only the selected bands within the selected step range |
| Cmd+C / Cmd+V | Copy / paste the selected band(s) |
| Cmd+Shift+C / Cmd+Shift+V | Copy / paste the entire pattern (all 8 bands plus LFO rate) |
| Cmd+S | Save the current pattern into the library |
| Cmd+O | Load the selected library pattern onto the grid (this does not send it unless Auto Send is on) |

### Toolbar groups

- **Edit** — Send, Auto Send, Seq Write, Undo, Redo, Clear All, Invert,
  Flip Channels.
- **Set** — Select all bands, clear the selection, and Set 8 / 16 / 24 /
  32 / 40 / 48 / 56 / 64 to resize whichever bands are currently selected.
- **Fit** — Fit 8 through 64, controlling how many columns are visible at
  once (view only, not data).
- **Zoom** — minus / plus, for fine pixel-level zoom control.
- **Band lengths** — eight number boxes, one per band. Tabbing from Band 1
  through Band 8 commits each one's value as you leave it, if it changed.
- **Clipboard** — Copy/Paste Pattern (the whole thing at once), Copy/Paste
  Band(s) (just the current band selection — this behaves as a whole-band
  copy if no steps are selected, or as a copyable step-range "phrase" if
  they are), and Init Pattern.
- **Row ops** — Clear steps, Init row, randomize steps/length/both, and
  save/load/delete a single band's data as a named row in your library.
- **Files** — Export the current pattern as a .syx file, export a selected
  library item the same way, or import one or more .syx files into your
  library (importing does not load anything onto the grid by itself).
- **Library** — search by name, browse the list sorted by slot, Load, Save
  Current, Delete, and Delete All (which asks for confirmation first).

If Import does nothing the first time you try it right after a cold
launch, force-quit MIDIWeb and reopen the page.

---

## Keyboard

One performance row at a time. Four modes: Triggered, Sustain, Mute, and
Step.

The Triggered, Sustain, and Mute keys all use the same computer-key row —
**A S D F G H J K** — for bands 1 through 8, and each key's cap shows both
the MIDI note name and the letter underneath it. In Step mode the **A** key
fires the Step (Note 108); **X** does the same from anywhere.

**One thing worth knowing about the note layout: the key-to-band mapping
runs in reverse of the note order.** The lowest note in each mode's range
is labeled Band 8, and the highest is labeled Band 1 — this matches how the
pattern's own SysEx dump orders its bands internally.

Left/Right arrow keys, with no other modifier held, cycle you through
Triggered → Sustain → Mute → Step in order.

| Control | Key |
|---------|-----|
| Latch | V |
| Last-note priority | N |
| Pattern clock reset | C, or the Note 65 button |
| Step | X |

**Triggered** notes are one-shots. With Last-note priority on, holding one
key and tapping a second creates a mono trill effect — releasing the
second returns to the first, sounding it again. Latch has no effect in
Triggered mode.

**Sustain** notes hold until you release the key, or indefinitely if Latch
is on.

**Mute** notes work against a mute map. With Latch on, mutes stay engaged
for as long as the clock keeps running.

Latch state is tracked separately per mode. If you latch a Mute note and
then switch to Sustain, that Mute key still shows as lit. Playing that same
band in Sustain or Triggered mode will release its Mute latch — this is a
deliberate "steal" behavior that follows the band, not the mode, and it can
happen even on the Keyboard page via the computer keyboard, though it's
most visible on the Stack page where all three rows are active at once. Note
also that on the Keyboard page specifically, Latch only actually works
through the computer keyboard — tapping notes with the mouse or a touch
screen on this page never latches them, regardless of whether the Latch
toggle is on; the Stack page's mouse/touch handling does support latching.

Finger/touch input on the on-screen keys is always active, regardless of
which input method you're otherwise using.

---

## Stack

All three performance rows active simultaneously.

| Row | Computer keys | MIDI notes |
|-----|---------------|------------|
| Mute | 1 2 3 4 5 6 7 8 | C1 to C2 white keys |
| Triggered | Q W E R T Y U I | C3 to C4 white keys |
| Sustain | A S D F G H J K | C5 to C6 white keys |

The same Latch, Last-note priority, Note 65, and Step controls from the
Keyboard page apply here too.

A single band cannot be in two modes at once — playing Sustain on band 8
while it has a latched Mute note releases that Mute latch, the same "steal"
behavior described on the Keyboard page, just easier to trigger here since
all three rows are live together.

Most computer keyboards can only report about six simultaneous key presses
at once, which limits how many notes you can play together by hand across
all three rows combined. Use Latch, or play with actual fingers on a touch
surface, if you need to hold more than that.

Stack's Mute row lights follow the same latch state as the Keyboard page's
Mute mode — they're the same underlying latches, just shown in two places.

Whenever a clip plays back a Mute, Trigger, or Sustain note — whether from
Play Clip or from the Playlist's clip list — the corresponding keys light
up on both the Keyboard and Stack pages for the duration of that note.

---

## Clips

A clip is a recorded take of your performance and transport actions. It is
not tied to any particular pattern, so the same clip can play over
different patterns at different times.

**What gets recorded:** Mute/Trigger/Sustain notes, the Note 65 clock
reset, the Note 108 step, Pattern Reset (CC90), five specific toggle
switches (Staccato, LFO, Frequency, Bypass, and Clock Sync), BPM changes,
Division changes, and Stop events.

**What does not get recorded:** the Main tab's continuous sliders (Drive,
Output, Mix, Envelope, Envelope Scale, Rate), the eight Filter Level
sliders, any SysEx pattern dump, Program Changes, or the pattern grid
itself.

**Workflow**

1. Backslash arms recording.
2. Shift+Enter starts both the clock and the take together.
3. Perform.
4. Backslash punches out and finalizes the clip.

Pressing Shift+Space mid-take writes a Stop event into the clip, but the
take itself keeps recording until you actually punch out with Backslash.

Save/Load/Delete for takes live on the Clips page. While you're on that
page specifically, Cmd+S saves the current take, Cmd+O loads a saved one,
and Cmd+X deletes whichever clip is currently selected.

The header's Play Clip button layers the loaded clip on top of whatever's
currently on the grid. Loop, Once, and Once + Halt for that clip's own
playback loop point live on the Clips page itself, not in the header.

A take is capped at roughly ten minutes or ten thousand recorded events,
whichever comes first, and is stored both in your browser's local storage
when you press Save, and inside any project file you save afterward.

T is Tap Tempo — tap it a few times in rhythm and it averages the interval
into a BPM value.

---

## Playlist

Two independent lists, sharing the same app clock, but not required to be
the same length as each other.

**Pattern list** — controls which pattern the MuRF's own sequencer is
actually playing.
**Clip list** — controls which performance clip fires on top of whatever
the pattern list is doing.

Each list has its own row count, and only that many rows are drawn on
screen. Each list also has its own independent Loop / Once / Once + Halt
setting for what happens when it reaches its end.

### Pattern row types

Every visible row in the pattern list is one of four types — there is no
such thing as a truly empty row:

- **Pattern** — you pick a saved pattern from your library. In Chain mode,
  Set Chain dumps it to a slot that's locked to that row's position (row 1
  always dumps to slot 2, row 2 to slot 3, and so on, skipping slots 1 and
  13). While the list is actually running, entering this row only ever
  sends a Program Change — no SysEx goes out during playback.
- **Rest** — despite how this might sound, a Rest row is **not** a Halt.
  Set Chain dumps a genuinely silent, blank pattern into that row's slot
  (using the same locked slot numbering as a Pattern row), and while the
  list runs, entering a Rest row sends nothing more than the same plain
  Program Change any other row would send — it just happens to be pointing
  at a slot with no active steps in it, which is what makes it silent.
- **EQ Bass** — sends a Program Change to slot 1 (the hardware's built-in
  Bass EQ pattern). No dump is ever sent for this row type, and nothing
  about it halts the clock — audio keeps passing through the EQ curve
  until something else (like a clip) takes over the bands.
- **EQ Mids** — the same as EQ Bass, but targets slot 13 (the Mids EQ)
  instead.

**A correction worth being explicit about, since it's easy to assume
otherwise:** whether the *next* row you enter also gets a Start message (in
addition to its Program Change) is not actually tied to Rest rows at all —
it's tied to whether a **clip** most recently played a Trigger or Sustain
note. If a clip plays one of those note types, the very next *Pattern* row
the list enters (not EQ rows — only Pattern rows) will also get a fresh
Start alongside its Program Change, because those note types are known to
stop the MuRF's own clock as a hardware side effect. This can happen
regardless of what row type you were sitting on when the clip note fired.

### Clip rows

A clip row is allowed to be genuinely empty. An empty clip row still
occupies however many bars you've set for it — that's how you line a clip
up with, say, pattern row 3: give it two empty clip rows first, then the
real clip on the third row.

A clip repeats to fill its row. Give a one-bar clip a four-bar row and it
plays four times, and the row's label says so ("4 clean passes"). If the row
isn't a whole number of clip lengths, the last pass is cut off where the row
ends, and any note the clip was holding is released at that point. A
fixed-length take (Length (bars) above 0) repeats at exactly that length. A
free-length take repeats at its last event's time rounded up to whole bars,
with that last event kept inside the pass.

The clip list doesn't need to span the whole pattern list either. A single
four-bar clip sitting under a twelve-bar pattern list will play its four
bars and then simply go quiet for the rest of the list, unless you've set
the clip list to Loop.

### Dump vs. Chain

- **Dump** — you choose the destination slot yourself, per Pattern row.
  Send This Row or Send All Rows writes the corresponding SysEx
  immediately. This mode is useful for just parking a set of patterns onto
  slots without actually running them as a list.
- **Chain** — slot numbers are locked to row order instead of being
  user-chosen. **Set Chain** unconditionally clears any Halt state first
  (see the safety section above), waits about 200ms for the clock to
  actually be ticking, re-asserts the currently selected Division (see the
  Clock section above for why that wait matters), stops the clock, dumps
  every Pattern and Rest row once (spaced out, about a quarter second
  apart), then finishes by sending a plain Program Change parking the
  MuRF on the first row's slot. From that point, Play only ever sends
  Program Changes during playback — no further SysEx goes out while the
  list is actually running.

**PC offset.** The **PC offset** field next to Set Chain (backed by
`state.clock.pcOffsetMs`, in milliseconds) shifts each row-advance
Program Change during playback earlier by that many milliseconds, to
compensate for the MuRF's own small delay between receiving a Program
Change and audibly starting the new pattern — most noticeable on sparse
patterns. It only affects the row-advance PCs sent during playback, not
Set Chain's own initial park PC.

Row-advance PCs are sent using Web MIDI's own timestamped scheduling
(`output.send(bytes, timestamp)`) rather than firing immediately from
inside the tick loop — the same treatment the clock's own 0xF8 pulses
already got. A real-hardware testing session using sparse "Metronome"
test patterns found step 1 occasionally re-firing on a chain
transition, consistent with the row-advance PC previously being sent
untimed and therefore at the mercy of whatever JS-thread jitter was
happening at that instant, rather than landing precisely on its
nominal tick. Scheduling it with an explicit timestamp lets the
browser's Web MIDI backend realize it precisely instead, and lets
PC offset apply as a real millisecond shift on that timestamp rather
than a tick-quantized lookahead.

You'll need to run Set Chain again any time you change the row count, a
row's type, or which pattern is assigned to a row — those changes don't
take effect on the hardware until you re-dump.

### How to run a list

1. Set how many pattern rows and how many clip rows you want.
2. Fill them in.
3. Turn Chain on, then press Set Chain.
4. Press Play.

Play starts both lists together, as long as each one actually has content
to play — a clip list with no clips named in it simply won't start.

**Reset Lists** (available both on this page and in the header, or via
Option+X) rewinds both lists back to row 1, zeroes both meters, and stops
the clock. It does not re-dump anything, and Set Chain stays active, so you
can just press Play again without re-running Set Chain. If a chain is
currently set, it also re-parks the MuRF on the chain's first row with a
Program Change before halting, so the next Play/Continue already starts
on the right pattern.

### Saving a whole list

The **Lists** toolbar at the top of the Playlist page lets you name and
save the pattern list and clip list together as one named preset,
independent of the pattern/clip libraries those rows point at:

- **Save list** (Cmd+S) — prompts for a name and stores the current row
  counts, row contents, and Loop/Once/Once+Halt settings for both lists.
- **Load list** (Cmd+O) — loads a saved list back onto the page. This does
  not dump or re-run anything on its own — press Set Chain (or Dump) again
  afterward if you want the hardware to reflect it.
- **Delete list** (Cmd+X) — deletes the selected saved list, after
  confirming.
- **Delete all from library** — clears every saved list, after confirming.
- **Export list / Import list** — saves or loads one named list as a
  standalone `.json` file, for moving a list to another machine or sharing
  it outside of a full project save.

Saved lists live in your browser's local storage, the same as the pattern
library, and your whole list library is also bundled into Save Project —
so either a project file or an exported list file can move your saved
lists to another machine.

### Loop / Once / Once + Halt

Each list has its own independent ending behavior:

- **Loop** — that list wraps back around to row 1 and keeps going. The
  highlight follows it back to the start.
- **Once** — that list simply stops where it is. The *other* list is
  unaffected and can keep running on its own.
- **Once + Halt** — this one is not scoped to just its own list: reaching
  the end here stops *both* lists, sends a real Halt, and stops the clock
  entirely. Use this when you actually want the whole performance to end,
  not just one of the two lists.

### Highlights and meters

The pattern-row highlight tracks the pattern list; the clip-row highlight
tracks the clip list independently — they are allowed to be sitting on
different row numbers at the same time. The header's Blue meter tracks the
pattern list's overall progress, and the Mint meter tracks the clip list's.

---

## Sequencer

An 8-band × up-to-64-step grid for programming Trigger, Sustain, and Mute
note data ahead of time instead of playing it live on Keyboard/Stack, plus
CC automation lanes for the Main tab's continuous controls. It runs on the
same shared app clock as everything else, so it can play alongside the
Playlist, or you can just press its own Play/Stop.

**The grid uses the same note vocabulary as Keyboard/Stack** — Trigger,
Sustain, and Mute each send the same per-band MIDI notes those pages use
(see the MIDI reference table below), plus the shared Step row (Note 108).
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
the middle of it without risking the MuRF's receiver outright (see the MIDI
safety section above) — the Sequencer automatically holds off sending
anything for the short window a dump is in flight, so it's safe to leave
running, but if you're not actively using it during a chain, pressing Stop
on it first is still the simplest way to keep the two features from
overlapping at all.

### Clear All

Wipes every band's Trigger/Sustain/Mute content, the Step row, and every CC
lane's points — the lanes themselves stay, just emptied.

---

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
  in the middle of a dump (see the MIDI safety section).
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
| CC9 | — | Rate / Division (the same message, sent from two different controls — see the Clock section) |
| CC20–27 | — | Filter Levels 1–8. CC20 doubles as the Halt payload (sent at value 0) |
| CC68 | — | Staccato (inverted: on = 0, off = 127) |
| CC70 | — | Envelope Scale |
| CC85 | — | LFO on/off |
| CC86 | — | Frequency Bass/Mids |
| CC87 | — | Bypass (inverted: on = 0, off = 127) |
| CC89 | — | Clock Sync arm |
| CC90 | — | Pattern Reset (deferred to the next beat if the MuRF is currently clock-synced, instant otherwise) |
| CC102 | — | Sets the device's MIDI channel; always transmitted on channel 1 itself |
| Notes 24–36 | — | Mute bands (note order runs opposite to band number — see the Keyboard section) |
| Notes 48–60 | — | Triggered bands |
| Notes 72–84 | — | Sustain bands |
| Note 65 | — | Pattern/clock reset |
| Note 108 | — | Step |
| 0xFA / 0xFB / 0xFC | — | Start / Continue / Stop |
| 0xF8 | — | Clock tick, 24 per quarter note |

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

## Not in this build

Ableton Link, following Song Position Pointer from an external clock,
gamepad mapping, an
overdub-style recording UI, recording the Pattern tab's grid directly into
a clip, drawn CC automation curves in the Sequencer (its lanes are sparse
per-tick values only, not ramps), saving the Sequencer's own grid content
with your project (see the Sequencer section above — record it as a clip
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
