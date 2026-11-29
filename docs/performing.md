# Keyboard and Stack pages

_Part of the [manual](../README.md)._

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
