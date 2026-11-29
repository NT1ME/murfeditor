# Main and Pattern pages

_Part of the [manual](../README.md)._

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
CC70, Rate is CC9 (shared with the Division control — see the note in
[the clock section](controls-and-clock.md#clock-in-plain-language)), and LFO Sweep is CC3.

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
the hardware — see the note at the top of the [manual](../README.md)). Turning Follow off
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
