# MIDI safety

_Part of the [manual](../README.md)._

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

**Halting cancels anything still waiting to send.** Set chain, the dump queue
and Send state finish on a timer: Set chain waits for the clock and spaces its
dumps out, and Send state sends its Program Change and pattern after the Main
values. If you press Halt, Pause All, Reset All or Reset Lists while one of
those is still waiting, the app cancels it, so no late Program Change or dump
reaches the halted MuRF. The status bar says what was cancelled (for example
`Reset all — cancelled Set chain / dumps`). Run Set chain or Send state again
when you're ready.

---
