# Clips and Playlist pages

_Part of the [manual](../README.md)._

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
  (see [MIDI safety](safety.md)), waits about 200ms for the clock to
  actually be ticking, re-asserts the currently selected Division (see
  [the clock section](controls-and-clock.md#clock-in-plain-language) for why that wait matters), stops the clock, dumps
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
