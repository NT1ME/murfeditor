// Central state object, undo/redo history, session persistence.
// (Classic script: shares one global scope with the other js/*.js files; load order is in index.html.)

// ============================================================
// MIDI MuRF Editor — Foundation
// ============================================================

const state = {
  midiAccess: null,
  output: null,
  channel: 1,
  ccs: {}, // 1-16
  autoSend: false,
  seqWrite: false,
  follow: false,
  latch: false,
  clock: {
    armed: false, running: false, recArm: false, recording: false, playClip: false,
    bpm: 120, div: 10, tick: 0, timer: null, lastTap: 0, taps: [],
    take: [], clip: null, clips: {},
    bank: 0, customDivs: [0, 1, 2, 4, 7, 10, 13, 15, 17, 19],
    clipMode: 'loop', clipBars: 0,
    seqStep: 0, halted: false,
    // 'internal' = the app's own rAF-driven free-running timer (default);
    // 'external' = follow MIDI Clock/Start/Continue/Stop from whichever
    // input port(s) have the Sync role checked on the MIDI tab, instead
    // of running the internal timer at all - see setClockSource().
    source: 'internal',
    extTickTimes: [], extLastTickAt: 0, extStalled: false, extWatchdog: null,
    // Only meaningful while source==='external': also arm MIDI Clock
    // Sync (CC89) on the MuRF and forward each incoming tick onward to
    // it, for a setup where the MuRF's own Animation clock needs to be
    // genuinely MIDI-synced (Division/CC9 only mean anything as a
    // clock divider while the MuRF is actually clock-synced) rather
    // than clocked externally via Tap/Step. Off by default - the
    // original external-clock-sync behavior (VC follows Push for its
    // own Sequencer/Playlist timing, MuRF stays untouched) still
    // applies unless this is explicitly turned on.
    relayToOutput: false
  },
  pattern: {
    slot: 12,          // 1-24
    lfo: 0,            // 0-255
    // 8 bands, UI order (Band 1 top = 1.8kHz)
    // each: { length: 1-64, steps: Set of 1-64 }
    bands: Array.from({ length: 8 }, () => ({ length: 16, steps: new Set() }))
  },
  clipboard: null,
  bandClipboard: null,
  selectedBands: [0],
  focusedBand: 0,
  bandAnchor: 0,
  focusedStep: 1,
  stepAnchor: 1,
  selectedSteps: [1],
  visibleSteps: 64,
  perfMode: 'triggered',
  notePriority: true,
  lastTabId: null,
  playlist: {
    mode: 'dump',
    rowCount: 4,
    rows: [],
    slotA: 12,
    slotB: 24,
    setChain: false,
    playMode: 'loop',
    clipName: '',
    clipCount: 0,
    clipRows: [],
    selectedRow: 0,
    running: false,
    clipRunning: false,
    rowIndex: 0,
    clipIndex: 0,
    patternTick: 0,
    clipTick: 0,
    clipPlayMode: 'loop',
    clipArmed: true,
    ping: 'A',
    preloaded: false,
    seqHalted: false
  },
  sequencer: {
    view: 'trigsus', // 'trigsus' | 'mute' - which sub-view is showing; Step is shared by both
    mode: 'trigger', // 'trigger' | 'sustain' - which type a click places (trigsus view only)
    totalSteps: 64,  // visible grid columns; column width = current division
    divisionIndex: 6, // index into SEQ_DIVISIONS - default 16th note straight
    snap: true, // off = ignore the division above, place at raw 1-tick resolution
    // bands[b]: pulses = Trigger (absoluteTick,...); blocks = Sustain
    // ({start: absoluteTick, len: ticks},...); muteBlocks = Mute, same
    // shape as blocks but independent - Mute rides on top of a live,
    // still clock-synced pattern rather than taking over the band the
    // way Trigger/Sustain do, so the two don't interact or block each
    // other.
    bands: Array.from({ length: 8 }, () => ({ pulses: [], blocks: [], muteBlocks: [] })),
    stepRow: { pulses: [] }, // absolute ticks, shared by both sub-views
    pendingBlock: null, // { band, startTick } - Sustain/Mute block start, waiting on a shift-click to size it
    focusedBlock: null, // { band, kind: 'blocks'|'muteBlocks', start } - resizable with Option+Left/Right
    running: false,
    activeSustainBands: [], // band indices with a Sustain note currently held, for clean note-offs on Stop
    activeMuteBands: [],    // same, for Mute notes
    // ccLanes[i] = { cc: <CC number>, points: [{tick, value}, ...] }
    // Deliberately simple, sparse per-step values (no drawable
    // automation curves/ramps) - full curve editing is a separate,
    // deferred "CC Automation" tab. A tick with no point sends nothing.
    ccLanes: []
  },
  mapExternalMode: false,
  mapExternalTarget: null,
  midiInputRoles: {},
  midiOutputRoles: {},
  remoteMappings: {}
};

const SESSION_KEY = 'murf-session-v27';
const undoStack = [];
const redoStack = [];
let undoLock = false;

const BAND_FREQ_TOP_TO_BOTTOM = [
  ['1.8 kHz', '3.4 kHz'],
  ['1.2 kHz', '2.2 kHz'],
  ['775 Hz', '1.5 kHz'],
  ['525 Hz', '1 kHz'],
  ['350 Hz', '675 Hz'],
  ['240 Hz', '450 Hz'],
  ['160 Hz', '300 Hz'],
  ['110 Hz', '200 Hz']
];

function snapshotPattern() {
  return {
    slot: state.pattern.slot,
    lfo: state.pattern.lfo,
    bands: state.pattern.bands.map(b => ({
      length: b.length,
      steps: Array.from(b.steps)
    }))
  };
}

function applySnapshot(snap) {
  if (!snap) return;
  state.pattern.slot = snap.slot;
  state.pattern.lfo = snap.lfo;
  state.pattern.bands = snap.bands.map(b => ({
    length: b.length,
    steps: new Set(b.steps)
  }));
  const slotEl = document.getElementById('patternSlot');
  const lfoEl = document.getElementById('patternLfo');
  if (slotEl) slotEl.value = snap.slot;
  if (lfoEl) lfoEl.value = snap.lfo;
}

function pushUndo() {
  if (undoLock) return;
  undoStack.push(snapshotPattern());
  if (undoStack.length > 60) undoStack.shift();
  redoStack.length = 0;
  persistSession();
}

function undo() {
  if (!undoStack.length) return;
  redoStack.push(snapshotPattern());
  undoLock = true;
  applySnapshot(undoStack.pop());
  buildGrid();
  undoLock = false;
  persistSession();
  setStatus('Undo');
}

function redo() {
  if (!redoStack.length) return;
  undoStack.push(snapshotPattern());
  undoLock = true;
  applySnapshot(redoStack.pop());
  buildGrid();
  undoLock = false;
  persistSession();
  setStatus('Redo');
}

function persistSession() {
  try {
    const portSel = document.getElementById('midiPort');
    localStorage.setItem(SESSION_KEY, JSON.stringify({
      channel: state.channel,
      portId: portSel ? portSel.value : '',
      visibleSteps: state.visibleSteps,
      pattern: snapshotPattern()
    }));
  } catch (_) {}
}

function restoreSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (_) {
    return null;
  }
}
