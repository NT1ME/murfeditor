# Pattern Editing and Clip Recording: a walkthrough

You'll build three patterns, chain them, then record a clip on top of the chain.
Every key below was actually pressed in the app and the result checked, so the
"you'll see" lines are real. Keys are written for a Mac: Cmd, Option, Shift.

The reference manual starts at `README.md` and continues in `docs/`. This is the hands-on version.

---

## Four things to know first

These cause almost every "why isn't it working" moment.

1. **G puts the keys on the grid.** Arrows, O, and the rest only drive the grid
   when the grid has focus. Click any button and the arrow keys go to that
   button instead, and stop doing anything. Press **G** to hand them back.
2. **Typing in a box switches the shortcuts off.** After you type in a number
   box (Length (bars), BPM, a band length), shortcuts are dead until you leave
   the box. **Tab** out, or click an empty spot on the page. (In the band
   length boxes Tab just hops to the next box.) G won't rescue you while the
   cursor is still in a box.
3. **The caret remembers its step.** Moving up or down changes the band but
   keeps the step number. Press **[** to jump back to step 1 before you start
   writing on a new band.
4. **Most buttons and keys act on the *selected* bands.** Set 16, Rnd Steps,
   Clr Steps, Init Row, Load Row, and Option+Left/Right only touch whatever is
   selected. **Cmd+A** selects all eight. **Escape** (or **U**) collapses the
   selection back to just the caret.

Also: steps past a band's length are dim and ignore clicks. Writing with **O**
past the end *grows the band to fit*. That's handy, and sneaky. An O at step 64
turns a 16-step band into a 64-step band. Cmd+Z undoes it.

---

## The screen, top to bottom

- **Slot** and **LFO** at the top. Slot is which MuRF pattern slot this will go
  to (2-12 Bass, 14-24 Mids). LFO is the pattern's LFO rate, 0-255.
- **Edit** row: Send Pattern, Auto Send, Seq write, Follow, Undo, Redo, Clear All,
  Invert, Flip Channels, Invert sel, Flip sel.
- **Set length**, **Fit**, **Zoom**: more on those below.
- The **grid**. Band 1 on top (1.8k Bass / 3.4k Mids), band 8 on the bottom
  (110 Hz / 200 Hz). A little **Step N** readout follows your mouse.
- **Band length boxes** under the grid.
- **Clipboard**, **Row**, **Files**, **Library** button groups at the bottom.

---

## Part 1: Pulse (moving, writing, selecting)

A steady thump, an offbeat tick, and a fill.

| # | Keys | What happens |
|---|------|--------------|
| 1 | **`** (backtick) | Moves from Main to the Pattern page. |
| 2 | **Cmd+I** | Init Pattern: every band length 1, empty. |
| 3 | **Cmd+A**, click **Set 16**, **Escape** | All eight bands are 16 steps long. |
| 4 | **G**, then **Down x7** | Caret is on band 8, the lowest. |
| 5 | **[**, **O** | Step 1 lights up. |
| 6 | **Right x4**, **O**, and do that twice more | Band 8 now has steps 1, 5, 9, 13. |
| 7 | **Up x3**, **[**, **Right x2**, **O** | Band 5, step 3. |
| 8 | **Right x4**, **O**, twice more | Band 5: 3, 7, 11, 15. The offbeats. |
| 9 | **Up x4**, **[**, **'**, **Right x4** | Band 1, step 13. (**'** jumps forward 8 steps, **;** jumps back 8.) |
| 10 | **Shift+Right x3** | Steps 13-16 are selected. |
| 11 | **O** | All four light up. Press O again and all four go off: O toggles. |
| 12 | **Escape** | Selection collapses to the caret. |

Other ways to write, and how to undo:

- **Mouse:** click a cell to toggle it. Drag across cells to paint. Start the
  drag on a lit cell and you erase instead.
- **Shift+click** cells to build a selection. The selection is a grid: every
  selected band at every selected step. O then writes all of it at once.
- **Click a band label** to select that band. Shift+click another label to add it.
- **Shift+Up / Shift+Down** grows the band selection from the caret. Reverse
  direction and it shrinks back.
- **[** and **]** jump to step 1 and step 64.
- **Cmd+Z** undo, **Cmd+Shift+Z** redo.

Save it: **Cmd+S**. A name box opens with a default like `slot-12`. Type
**Pulse**, hit **Enter**.

---

## Part 2: Stairs (Seq Write)

Seq Write is the fast way to enter a pattern: one key per band, Space to move on.

| # | Keys | What happens |
|---|------|--------------|
| 1 | **Cmd+I**, **Cmd+A**, click **Set 8**, **Escape**, **G**, **[** | Fresh pattern, 8 steps, caret on step 1. |
| 2 | **N** | Button reads **Seq write: On**. |
| 3 | **J**, **Space**, **H**, **Space**, **Y**, **Space**, **T**, **Space**, **R**, **Space**, **E**, **Space**, **W**, **Space**, **Q**, **Space** | A diagonal staircase, band 8 at step 1 up to band 1 at step 8. |
| 4 | **N** | Seq Write off. |
| 5 | **Cmd+S**, name it **Stairs Up** | Saved. |
| 6 | **F** | Band order flips, so the stairs run the other way. |
| 7 | **Cmd+S**, name it **Stairs Down** | A second pattern for free. |

The stamp keys are **Q W E R T Y H J** for bands 1 through 8. Each one toggles
that band at the caret's step, so press the same key again to remove it.
Press several letters before Space and you get a chord: **Q W** writes bands 1
and 2 on the same step.

Seq Write and Auto Send can't both be on. Turning Seq Write on switches Auto
Send off, and Auto Send refuses to turn on while Seq Write is on.

---

## Part 3: Drift (lengths, copying, transforms)

Give each band a different length and they loop at different rates, so the
pattern doesn't line up the same way again for 1,680 steps. Lengths here:
16, 12, 10, and 7.

**Set the lengths and write the notes**

| # | Keys | Result |
|---|------|--------|
| 1 | **Cmd+I**, **G**, **Down x7**, **[** | Band 8, step 1. |
| 2 | **Option+Right x15** | Band 8 length goes 1 to 16. Option+Right adds one, Option+Left removes one. |
| 3 | **O**, **Right x6**, **O**, **Right x3**, **O** | Band 8: 1, 7, 10. |
| 4 | **Up x2**, **[**, **Option+Right x11** | Band 6, length 12. |
| 5 | **O**, **Right x4**, **O**, **Right x4**, **O** | Band 6: 1, 5, 9. |
| 6 | **Up x2**, **[**, **Option+Right x9** | Band 4, length 10. |
| 7 | **Right x2**, **O**, **Right x5**, **O** | Band 4: 3, 8. |
| 8 | **Up x2**, **[**, **Option+Right x6** | Band 2, length 7. |
| 9 | **Shift+Right**, **O** | Band 2: steps 1 and 2. |

**Copy a phrase**

With steps 1-2 on band 2 still selected:

| Keys | Result |
|------|--------|
| **Cmd+C** | Copies that little phrase. |
| **Cmd+Right x3** | Slides the *selection* (not the notes) over to steps 4-5. |
| **Cmd+V** | Pastes the phrase there. Band 2 is now 1, 2, 4, 5. |

Cmd+arrows move the selection around without changing its size. Slide it down
to another band and paste again to drop the same phrase there. Pasting past a
band's end lengthens it.

**Transform just part of it**

| Keys | Result |
|------|--------|
| **Escape**, **[**, **Shift+Right x6** | Band 2, steps 1-7 selected. |
| **Cmd+Shift+I** | Inverts only that selection. Band 2 becomes 3, 6, 7. Press it again to put it back. |
| **Cmd+Shift+F** | Swaps the selected bands with each other (first with last, and so on), only for the selected steps. |
| **I** | Inverts every step on every band, ignoring the selection. |
| **F** | Reverses the order of all eight bands (1 with 8, 2 with 7...), ignoring the selection. |

**Cmd+Shift+I / Cmd+Shift+F** follow your selection. Plain **I / F** always
do the whole pattern.

**More ways to change length**

- **Comma** shrinks every selected band to the shortest of them. **Period**
  grows them all to the longest.
- Drag the little **handle** on the last cell of a band's row.
- The **band length boxes** under the grid: up/down arrows nudge by one, or
  type a number and press Enter.
- **Set 8 / 16 / ... / 64** buttons set the selected bands.
- **Fit 8 ... 64** changes how many columns you can see. It never changes data.
- **-** and **=** zoom the grid out and in.

**Row tools** (buttons under the grid, all work on the selected bands)

| Button | Does |
|--------|------|
| Clr Steps | Empties the band, keeps its length. |
| Init Row | Length 1, empty. |
| Rnd Steps | Random on/off for every step. |
| Rnd Len | Random length, 1-64. |
| Rnd Both | Random length and steps. |
| Save Row | Saves the band the *caret* is on as a named row. |
| Load Row | Puts the saved row, length included, on every *selected* band. |

Rnd is great for happy accidents. Cmd+Z backs out of the bad ones.

**Safety nets and resets**

- **Cmd+Shift+C** copies the whole pattern (all eight bands plus the LFO rate).
  **Cmd+Shift+V** pastes it back. Do it before you experiment.
- **Cmd+X** clears every step on every band and keeps the lengths.
- **Cmd+I** resets everything to length 1, empty.

Save this one as **Drift**: **Cmd+S**, type the name, Enter.

---

## Part 4: Hearing it and keeping it

- **P** sends the pattern to the slot as a SysEx dump. If the MuRF is already
  on that slot you hear it right away. Otherwise pick the slot on the Main
  tab. Don't send while the MuRF is Halted (see the safety section of the
  manual).
- **A** toggles **Auto Send**. Turning it on sends immediately, then it
  re-sends after every edit. Good for tweaking by ear. Careful with Rnd and
  Invert while it's on, because every one gets sent.
- **Shift+F** toggles **Follow**: the grid shows each band's live playhead
  while the clock runs, and mouse clicks on cells are locked. Heads up: the
  keyboard is *not* locked. O and the arrows still edit at the caret you
  can't see, so turn Follow off before you edit. Shift+F again gets your
  caret back.
- **Library:** the dropdown lists saved patterns by slot. The search box
  filters by name or slot. **Cmd+O** loads the selected one onto the grid
  *without sending it*. Set **Send as slot** first to aim it at a different
  slot. Saving a pattern also remembers where your Main-tab sliders were, and
  loading puts them back on screen (nothing is sent). To put them on the box,
  go to the Main page and press **Send panel**. It sends the values one at a
  time, a quarter of a second in all. Skip it and the box keeps its own
  settings.
- **Files:** Export Current .syx, Export Library Item, Import .syx.

---

## Part 5: Chain them

On the **Playlist** page (the manual has the full story):

1. Pattern list **Rows**: 3.
2. Row 1 type **Pattern**, pick **Pulse**, bars **4**. Row 2: **Stairs Up**, 4.
   Row 3: **Drift**, 8. (Patterns only appear if they're in the library. Hit
   **Refresh patterns** if one is missing.)
3. Pick Loop, Once, or Once + Halt for the end of the list.
4. Click **Chain**, then **Set chain**. Wait for **"Chain set - parked on slot 2."**
   Rows go to slots 2, 3, 4 in order. With Ableton as the clock, have it
   playing when you press Set chain.
5. Stop Ableton, then press Play in Ableton from the top of the song.

---

## Part 6: Record a clip on top of the chain

A clip is a recording of what you *play*, not of the pattern. It records:

- Notes: Mute, Trigger, Sustain, plus Step (note 108) and Clock Reset (note 65).
- Pattern Reset (**Z**), and the five toggles: Staccato, LFO, Freq, Bypass, Clock Sync.
- BPM changes, Division changes, and Stop.

It does **not** record the sliders (Drive, Output, Mix, Envelope, Env Scale,
Rate), the filter levels, Program Changes, or SysEx dumps.

**Recording**

1. **Backslash** arms recording. The header Rec button says **Arm**.
2. Press Play in Ableton from the top. The chain and the recording start
   together, and the button says **REC**. (Without Ableton, **Shift+Enter**
   starts the app's own clock instead.)
3. Perform. On the **Keyboard** page, **A S D F G H J K** play the bands for
   the current mode, and **Left/Right** arrows cycle Triggered, Sustain, Mute,
   Step. **V** is Latch. The **Stack** page puts all three rows under your
   fingers at once. **L**, **B**, **M**, **Shift+S** flip the toggles.
   **Z**, **X**, **C** are Pattern Reset, Step, Clock Reset.
4. **Backslash** again punches out. The status bar says **"Take in memory -
   Save take on Clips tab"**. The clock and the chain keep running.
5. On the **Clips** page: **Cmd+S**, name it, **Enter**.

Punch out before you stop and restart Ableton. The take keeps recording and
the tick count starts over at zero, so the second pass's events land back at
the start, on top of the first pass.

**The Length (bars) box**

Set it above 0 and the take ends itself after that many bars. But it ends by
sending a **Halt and a Stop** to the MuRF. That's right for a take that ends
the piece, and wrong for layering over a running chain. For layering, leave
it at 0 and punch out by hand. If you type a number there, Tab out of the box
(or click an empty spot) before pressing Backslash.

**Playing it back with the chain**

On the Playlist page, in the **Clip list**: Rows 1, choose the clip, and set
its **bars** to the total length of the chain you recorded over (4 + 4 + 8 =
16). Start from Ableton and both lists start together.

Two things about clip rows:

- A clip **repeats to fill its row**. A 2-bar clip in an 8-bar row plays four
  times, and the row's label says "4 clean passes". If the row isn't a whole
  number of clip lengths, the last pass is cut off where the row ends (any
  held note is released there).
- A free-length clip's length is wherever its *last event* happened, rounded
  up to whole bars, not when you hit Backslash. A clip recorded over the whole
  chain only needs one row as long as the chain. Use a short clip in a long
  row when you want it to loop.

The header **Play clip** (Cmd+Shift+Enter) plays a clip on its own and starts
its own clock. With Ableton driving, use the clip list instead. **Loop**,
**Once**, and **Once + Halt** on the Clips page are for Play clip. Once + Halt
ends with the MuRF halted and Clock Sync off.

---

## Part 7: Change Division from Ableton

Once the chain is running you can change the clock division from Ableton
without touching the VC. A CC from Ableton picks the division: the Division
dropdown moves, the box gets the new CC9, and a take being recorded captures
it.

**One-time setup**

1. In Live's MIDI preferences, turn on **Track** for the IAC Driver output.
   (Sync is already on for the clock.)
2. Put a MIDI track on IAC Driver (Bus 1), on a channel nothing else uses.
   Say channel 16. Give it a clip with a CC in its envelope lane, or a Max
   device, so you have something to send.
3. In the VC, turn on **Map External** (header), **click the Division
   dropdown**, then send that CC. The status bar says
   `Learned: divSelect <- IAC Driver Bus 1 CC.. ch16`.
4. Click **Map External** again to leave learn mode. The mapping is saved.

**What to send.** The CC's *value* is the division. Any value inside a
division's range works, so send the middle one:

| Division | Send | Division | Send |
|---|---|---|---|
| 4 bars | 3 | quarter | 67 |
| 3 bars | 9 | dotted 8th | 73 |
| 2 bars | 16 | quarter triplet | 80 |
| dotted whole | 22 | 8th | 86 |
| whole | 29 | dotted 16th | 93 |
| dotted half | 35 | 16th | 99 |
| whole triplet | 41 | dotted 32nd | 105 |
| half | 48 | 32nd | 112 |
| dotted quarter | 54 | dotted 64th | 118 |
| half triplet | 61 | 64th | 124 |

Sending a value in the division that's already current does nothing.

**Things to watch**

- **Timing is handled for you.** Division only takes hold once the MuRF
  has been receiving real clock ticks for a moment, so the VC moves the
  dropdown right away but holds the CC9 until the clock is running, the
  MuRF isn't halted, no pattern dump is going out, and about 200 ms of
  ticks have passed. The status bar says `held - <reason>` while it waits,
  then sends once. If several CCs arrive meanwhile, only the last counts.
  (The MuRF only treats CC9 as a divider while it's MIDI-synced, which
  means Relay -> MuRF is on.)
- **Pick a CC number the MuRF doesn't use for itself.** Not 20 (Halt / Filter 1)
  and not 102 (sets the MuRF's channel). The VC doesn't forward this CC, so
  it's only a problem if that stream ever reaches the MuRF, but it's free to
  avoid. 110 works.
- **No notes on that track in the Mute, Trigger, or Sustain ranges.** Track
  passes them straight through to the bands. Notes can't learn the Division
  mapping, only a CC can.

---

## Part 8: Run the VC on the iPad

*Unlike Parts 1–7, this part is a plan that hasn't been tried end to end on the
real rig yet. Treat the "check this first" step below as essential.*

Everything so far assumes the VC runs on the Mac next to Ableton, with clock
over the IAC bus. To run it on the iPad instead, the iPad gets its own hub
(the MuRF plugs into that) and talks to the Mac over one Ethernet cable.
Clock and Push notes travel over that cable as Network MIDI, and TouchOSC
shares the same cable.

**Why not plug the iPad into the Mac with IDAM?** The iPad's single USB-C port
can't be a *device* for the Mac and a *host* for its own hub at the same time.
With IDAM running, nothing plugged into the iPad works, so the MuRF couldn't
connect to it. Ethernet avoids that.

**What you need**

- A USB-C hub for the iPad that does three things at once: charging
  pass-through, an Ethernet port, and a USB port.
- A class-compliant USB MIDI interface (one that needs no driver) on that hub,
  connected to the MuRF.
- A USB-to-Ethernet adapter on the MacBook's hub (or the Mac mini's built-in
  Ethernet port).
- One ordinary Ethernet cable (Cat5e or Cat6) from the iPad hub to the Mac.
  No router or switch, and no special cable.

**Check this first, before buying anything.** Open the VC in MIDIWeb on the
iPad, set up Network MIDI (step 3 below), and look at the VC's **MIDI** tab.
If **Network Session 1** never shows up as an input, this setup won't work
in MIDIWeb and the rest isn't worth buying.

**One-time setup**

1. **Give both ends a fixed address.** Without a router they'd eventually pick
   their own, but that can take a minute and can change. With fixed ones the
   link is instant and TouchOSC always knows where to send.
   - Mac: System Settings → Network → the USB Ethernet adapter → Details →
     TCP/IP → Configure IPv4: **Manually**. IP `192.168.50.1`, subnet mask
     `255.255.255.0`, Router blank.
   - iPad: Settings → Ethernet (it appears once the hub is plugged in) → the
     adapter → Configure IP → **Manual**. IP `192.168.50.2`, subnet
     `255.255.255.0`, Router blank.

   Leaving Router blank keeps both devices on Wi-Fi for the internet; the
   cable only carries what goes between them.
2. **Bring your work over.** Each browser keeps its own saved patterns, rows,
   clips and playlists, so the iPad's VC starts empty. On the Mac's VC press
   **Save project** (Cmd+Shift+S), get the file to the iPad (AirDrop or
   iCloud), then **Open project** (Cmd+Shift+O) on the iPad. It merges and
   sends nothing to the MuRF.
3. **Network MIDI.** With the VC open on the iPad, on the Mac open Audio MIDI
   Setup → Window → **Show MIDI Studio** → the globe icon (Network). Create a
   session, tick it on, find the iPad in the Directory list and click
   **Connect**.
4. **Ableton.** In Live's MIDI preferences, under outputs, turn on **Sync**
   (clock) and **Track** (Push notes) for **Network Session 1**.
5. **The VC on the iPad**, MIDI tab:
   - Output: the USB MIDI interface on the iPad's hub (the MuRF).
   - Input **Network Session 1**: turn on **Sync** and **Track**.
   - Turn on **Relay → MuRF** (it appears next to the EXT badge once Sync is
     on). The MuRF's clock should go *through* the VC, never straight from
     Ableton. The VC holds clock back while a pattern dump is going out, and
     a clock byte landing inside a dump can lock up the MuRF's MIDI.
6. **Division from Ableton (Part 7)** needs learning again. A mapping
   remembers the port it came from, and on the iPad that's Network Session 1,
   not the IAC bus. Route the Division track to Network Session 1 and repeat
   Part 7's learn steps.
7. **TouchOSC** on the iPad: send to `192.168.50.1` (the Mac) on the port your
   Ableton or Max device listens on. If the Mac sends anything back, it goes to
   `192.168.50.2`.

**Things to watch**

- **Wired only for clock.** Over the cable, Network MIDI adds about a
  millisecond. Over Wi-Fi it can spike by tens of milliseconds, which is fine
  for TouchOSC knobs but not for clock.
- **It isn't zero latency.** The browser relaying each tick can add a few
  milliseconds of wobble. If the MuRF sits slightly behind Ableton, nudge
  **MIDI Clock Sync Delay** for Network Session 1 in Live's MIDI preferences.
- **Check it before a gig.** Play a pattern against Ableton for a few minutes
  and watch the MuRF's sync LED. If it wanders, go back to running the VC on
  the Mac with the IAC bus. That's the setup with the fewest moving parts.
- **After an update to the app,** force-quit MIDIWeb and reopen it, then check
  the build stamp at the bottom right of the VC.

---

## Gotchas, in one place

- Arrows dead? Press **G**.
- Shortcuts dead after typing in a box? **Tab** out, or click an empty spot.
- Follow on? Keys still edit, invisibly. Shift+F off before editing.
- Write past the end of a band and it grows. Cmd+Z.
- Nothing reaches the MuRF until you press **P** or turn on Auto Send.
- Set N, Rnd, Clr Steps, Init Row, and Load Row only affect selected bands.
  **Cmd+A** first if you mean all of them.
- A fixed-length take and Once + Halt both leave the MuRF halted. Send Start
  before you send it anything else.
- If a Cmd+Shift shortcut doesn't fire while recording the video, your browser
  may be claiming it. The matching button does the same thing.

---

## Cheat sheet (Pattern page)

| Do this | Keys |
|---------|------|
| Next / previous page | **`** / **Shift+`** |
| Grid focus | **G** |
| Move caret | Arrows |
| Jump to step 1 / 64 | **[** / **]** |
| Jump 8 steps back / forward | **;** / **'** |
| Select a range of steps / bands | **Shift+arrows** |
| Select all bands | **Cmd+A** |
| Collapse to caret | **Escape** or **U** |
| Slide the selection | **Cmd+arrows** |
| Toggle selected cells | **O** |
| Band length -1 / +1 | **Option+Left / Right** |
| Match selected bands to shortest / longest | **,** / **.** |
| Seq Write on/off | **N** |
| Stamp bands 1-8 at the caret | **Q W E R T Y H J** (then **Space** to advance) |
| Invert whole pattern / selection | **I** / **Cmd+Shift+I** |
| Flip bands, whole / selection | **F** / **Cmd+Shift+F** |
| Copy / paste band or phrase | **Cmd+C** / **Cmd+V** |
| Copy / paste whole pattern | **Cmd+Shift+C** / **Cmd+Shift+V** |
| Undo / redo | **Cmd+Z** / **Cmd+Shift+Z** |
| Clear all steps | **Cmd+X** |
| Init pattern | **Cmd+I** |
| Zoom out / in | **-** / **=** |
| Follow | **Shift+F** |
| Send / Auto Send | **P** / **A** |
| Save to / load from library | **Cmd+S** / **Cmd+O** |
| Arm / punch out recording | **Backslash** |
| Show key captions on every button | **?** (again to hide) |

---

## Recording the video

**Showing your keys on screen.** On a Mac, the free one is **KeyCastr**. Get it
from its GitHub releases page or with `brew install --cask keycastr`. It shows
each keypress in a floating overlay, with the modifier symbols (⌘ ⌥ ⇧) that
match the ones the app prints on its own key captions.

- It needs permission: System Settings, Privacy & Security, **Accessibility**
  (newer macOS may also ask for Input Monitoring). Quit and reopen it after
  allowing.
- This app is full of plain-letter shortcuts (O, G, N, Q W E R T Y H J), so make
  sure KeyCastr is set to show **all** keys, not only command-key combos.
- Park the overlay at the **top** or the right. The app's status bar is
  bottom-left, and that's where the app tells you what just happened.

Other options: **Keystroke Pro** (paid), ScreenFlow and Camtasia (paid editors
that record keystrokes), or **OBS** with the free **Input Overlay** plugin if
you're recording through OBS.

**The app's own overlay.** Press **?** and every button gets its shortcut
printed on it. Press **?** again to hide them. Good for the first minute of a
video.

**Recording.** **Cmd+Shift+5** is the built-in screen recorder, and OBS is the
other common choice. Screen recording doesn't pick up your audio interface by
default, so if you want the MuRF in the video, record it from your interface
or DAW separately and line it up in the edit, or route it through a loopback
device like BlackHole.
