// Timing and note constants, with why each number is what it is.
// (Classic script: shares one global scope with the other js/*.js files; load order is in index.html.)

// MIDI clock resolution: 24 ticks per quarter note, so 96 per 4/4 bar.
const TICKS_PER_QUARTER = 24;
const TICKS_PER_BAR = 96;
// A take recorded with no fixed length is cut off after this many ticks (a safety cap).
const MAX_TAKE_TICKS = 24 * 24 * 64;

// The MuRF's command notes: Step 108 (advance/stop pattern) and 65 (reset pattern clock),
// each sent as a short note-on / note-off pulse.
const MURF_NOTE_STEP = 108;
const MURF_NOTE_CLOCK_RESET = 65;
const MURF_COMMAND_GATE_MS = 50;

// ~16ms is what a dragged slider already sends at; 25ms stays clear of that.
const PANEL_SEND_GAP_MS = 25;

// 200ms is a proven floor, not a guess: a 267-byte dump physically takes
// ~85ms to transmit at MIDI's fixed 31250 baud, and an 80ms gap once
// corrupted a chained dump outright (the next dump's F0 landed before
// the previous one's F7 finished going out), wedging the device until
// a physical bypass. 250ms keeps clear margin above that floor while
// cutting Set Chain's total dump time well below the 1000ms this had
// been bumped to as an earlier, unconfirmed diagnostic.
const DUMP_GAP_MS = 250;

// How long Set Chain waits after its opening transport message before sending
// CC9 (Division). CC9 only acts as a clock divider once real clock ticks have
// reached the MuRF; sent sooner it behaves like a send into a stopped device
// and the division doesn't hold. 200 ms was confirmed on hardware from a cold
// start, after Halt, and after Pause All.
const DIVISION_LOCK_DELAY_MS = 200;

// How long a Halt must have been in place before Set Chain's own Start can
// reliably clear it. On hardware a ~3.6 s gap broke MIDI outright; every gap of
// 24 s or more (five runs, up to ~62 s) was clean, so 24 s is the shortest gap
// confirmed safe. Read through state.clock.haltSettleMs so it can be changed
// from the console while testing, without a redeploy.
const HALT_SETTLE_MS = 24000;

const SEQ_TRIGGER_GATE_MS = 30; // fixed short gate for a Trigger/Step pulse's Note Off
