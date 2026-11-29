// Performance input: keyboard, stack, latch, computer-key notes.
// (Classic script: shares one global scope with the other js/*.js files; load order is in index.html.)

// ---------- Keyboard / Performance ----------
const NOTE_MAPS = {
  // Filter 1-8 white keys
  mute:      [24, 26, 28, 29, 31, 33, 35, 36],      // C1-C2 area
  triggered: [48, 50, 52, 53, 55, 57, 59, 60],  // C3-C4
  sustained: [72, 74, 76, 77, 79, 81, 83, 84],  // C5-C6
  step:      [108]
};

function initKeyboard() {
  const kb = document.getElementById('keyboard');
  // Mono stack for Sustained: last-note priority, release returns to previously held note
  // Each entry: { note, pointerId }
  let monoStack = [];
  // Non-sustained: single active note + pointer for sliding
  let slideNote = null;
  let slidePointerId = null;
  // Map pointerId -> note for mono multi-touch
  const pointerNotes = new Map();

  function soundingNote() {
    return monoStack.length ? monoStack[monoStack.length - 1].note : null;
  }

  function refreshKeyVisuals() {
    kb.querySelectorAll('.key').forEach(k => k.classList.remove('active'));
    if (state.notePriority && (state.perfMode === 'sustained' || state.perfMode === 'triggered')) {
      monoStack.forEach(({ note }) => {
        const el = kb.querySelector(`.key[data-note="${note}"]`);
        if (el) el.classList.add('active');
      });
    } else if (slideNote !== null) {
      const el = kb.querySelector(`.key[data-note="${slideNote}"]`);
      if (el) el.classList.add('active');
    }
  }

  function monoNoteOn(note, pointerId) {
    monoStack = monoStack.filter(x => x.note !== note);
    const prev = soundingNote();
    monoStack.push({ note, pointerId });
    pointerNotes.set(pointerId, note);
    if (prev !== null && prev !== note) sendNoteOff(prev);
    sendNoteOn(note, 100);
    refreshKeyVisuals();
  }

  function monoNoteOffByPointer(pointerId) {
    const note = pointerNotes.get(pointerId);
    if (note === undefined) return;
    pointerNotes.delete(pointerId);
    const wasTop = soundingNote() === note;
    monoStack = monoStack.filter(x => x.pointerId !== pointerId && x.note !== note);
    if (wasTop) {
      sendNoteOff(note);
      const next = soundingNote();
      if (next !== null) sendNoteOn(next, 100);
    }
    refreshKeyVisuals();
  }

  function monoAllOff() {
    const top = soundingNote();
    if (top !== null) sendNoteOff(top);
    monoStack = [];
    pointerNotes.clear();
    refreshKeyVisuals();
  }

  function simpleNoteOn(note) {
    if (slideNote === note) return;
    if (slideNote !== null) sendNoteOff(slideNote);
    slideNote = note;
    sendNoteOn(note, 100);
    refreshKeyVisuals();
  }

  function simpleNoteOff() {
    if (slideNote !== null) {
      sendNoteOff(slideNote);
      slideNote = null;
    }
    refreshKeyVisuals();
  }

  function keyFromPoint(x, y) {
    const el = document.elementFromPoint(x, y);
    if (el && el.classList.contains('key') && kb.contains(el)) return el;
    return null;
  }

  function renderKeys() {
    monoAllOff();
    simpleNoteOff();
    slidePointerId = null;
    kb.innerHTML = '';
    const notes = NOTE_MAPS[state.perfMode] || NOTE_MAPS.triggered;
    notes.forEach((note, i) => {
      const key = document.createElement('div');
      key.className = 'key' + (notes.length === 8 ? (' band' + (7 - i)) : '');
      if (state.perfMode === 'step') key.textContent = 'STEP';
      else {
        const letter = 'asdfghjk'[i] || '';
        key.innerHTML = '<span class="knote">' + noteName(note) + '</span><span class="kcomp">' + letter.toUpperCase() + '</span><span class="kband">Band ' + (8 - i) + '</span>';
      }
      key.dataset.note = note;
      kb.appendChild(key);
    });
    applyLatchLights();
  }

  const isMono = () => state.notePriority && state.perfMode === 'triggered';

  kb.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const key = keyFromPoint(e.clientX, e.clientY);
    if (!key) return;
    const note = parseInt(key.dataset.note, 10);
    if (isMono()) {
      try { kb.setPointerCapture(e.pointerId); } catch (_) {}
      monoNoteOn(note, e.pointerId);
    } else {
      if (slidePointerId !== null) return;
      slidePointerId = e.pointerId;
      try { kb.setPointerCapture(e.pointerId); } catch (_) {}
      simpleNoteOn(note);
    }
  });

  kb.addEventListener('pointermove', (e) => {
    e.preventDefault();
    const key = keyFromPoint(e.clientX, e.clientY);
    if (!key) return;
    const note = parseInt(key.dataset.note, 10);
    if (isMono()) {
      // If this pointer already owns a note and moved to a new key, retarget
      if (pointerNotes.has(e.pointerId) && pointerNotes.get(e.pointerId) !== note) {
        monoNoteOffByPointer(e.pointerId);
        monoNoteOn(note, e.pointerId);
      }
    } else if (e.pointerId === slidePointerId) {
      simpleNoteOn(note);
    }
  });

  const endPointer = (e) => {
    e.preventDefault();
    if (isMono()) {
      monoNoteOffByPointer(e.pointerId);
    } else if (e.pointerId === slidePointerId) {
      simpleNoteOff();
      slidePointerId = null;
    }
    try { kb.releasePointerCapture(e.pointerId); } catch (_) {}
  };
  kb.addEventListener('pointerup', endPointer);
  kb.addEventListener('pointercancel', endPointer);

  document.querySelectorAll('[data-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-mode]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.perfMode = btn.dataset.mode;
      renderKeys();
    });
  });

  document.getElementById('btnNoteReset').addEventListener('click', () => {
    flashBtn('btnNoteReset');
    sendNoteOn(65, 100);
    setTimeout(() => sendNoteOff(65), 50);
    setStatus('Note 65 — Pattern clock reset');
  });
  document.getElementById('btnNotePriority').addEventListener('click', () => {
    state.notePriority = !state.notePriority;
    const b = document.getElementById('btnNotePriority');
    b.classList.toggle('on', state.notePriority);
    b.textContent = 'Last-note priority: ' + (state.notePriority ? 'On' : 'Off');
  });

  renderKeys();
}


const PERF_KEY_ROWS = {
  mute:      '12345678',
  triggered: 'qwertyui',
  sustained: 'asdfghjk'
};
const perfHeld = new Map();

function perfNoteForKey(k) {
  const tab = activeTab();
  if (tab === 'keyboard') {
    if (state.perfMode === 'step') return k === 'a' ? 108 : null;
    const row = PERF_KEY_ROWS[state.perfMode];
    if (!row) return null;
    const idx = row.indexOf(k);
    if (idx < 0) return null;
    return (NOTE_MAPS[state.perfMode] || [])[idx];
  }
  if (tab === 'stack') {
    for (const mode of ['mute', 'triggered', 'sustained']) {
      const idx = PERF_KEY_ROWS[mode].indexOf(k);
      if (idx >= 0) return { note: NOTE_MAPS[mode][idx], mode, idx };
    }
  }
  return null;
}

function initStack() {
  function paint(id, mode) {
    const el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = '';
    const rowKeys = { mute: '12345678', triggered: 'qwertyui', sustained: 'asdfghjk' }[mode];
    NOTE_MAPS[mode].forEach((note, i) => {
      const key = document.createElement('div');
      key.className = 'key band' + (7 - i);
      key.innerHTML = '<span class="knote">' + noteName(note) + '</span><span class="kcomp">' + (rowKeys[i] || '').toUpperCase() + '</span><span class="kband">Band ' + (8 - i) + '</span>';
      key.dataset.note = note;
      key.dataset.mode = mode;
      el.appendChild(key);
    });
  }
  paint('stackMute', 'mute');
  paint('stackTrig', 'triggered');
  paint('stackSus', 'sustained');

  const stacks = { mute: [], triggered: [], sustained: [] };
  function top(mode) { const s = stacks[mode]; return s.length ? s[s.length - 1] : null; }
  function vis() {
    document.querySelectorAll('#view-stack .key').forEach(k => k.classList.remove('active'));
    ['mute','triggered','sustained'].forEach(mode => {
      stacks[mode].forEach(note => {
        const el = document.querySelector('#view-stack .key[data-mode="' + mode + '"][data-note="' + note + '"]');
        if (el) el.classList.add('active');
      });
    });
    applyLatchLights();
  }
  function rowOn(mode, note) {
    const s = stacks[mode];
    const prev = top(mode);
    stacks[mode] = s.filter(n => n !== note);
    stacks[mode].push(note);
    if (state.notePriority && mode === 'triggered' && prev !== null && prev !== note) sendNoteOff(prev);
    sendNoteOn(note, 100);
    vis();
  }
  function rowOff(mode, note) {
    const prev = top(mode);
    stacks[mode] = stacks[mode].filter(n => n !== note);
    if (prev === note) {
      sendNoteOff(note);
      const n = top(mode);
      if (n !== null && state.notePriority) sendNoteOn(n, 100);
    }
    vis();
  }

  function bindRow(id, mode) {
    const root = document.getElementById(id);
    const held = new Map();
    root.addEventListener('pointerdown', (e) => {
      const key = e.target.closest('.key');
      if (!key) return;
      e.preventDefault();
      root.setPointerCapture(e.pointerId);
      const n = parseInt(key.dataset.note, 10);
      const canLatch = state.latch && (mode === 'mute' || mode === 'sustained');
      if (canLatch && perfLatched.has(n)) { releaseNote(n); return; }
      stealBand(n);
      held.set(e.pointerId, n);
      rowOn(mode, n);
      if (canLatch) perfLatched.add(n);
    });
    root.addEventListener('pointermove', (e) => {
      if (!held.has(e.pointerId)) return;
      const el = document.elementFromPoint(e.clientX, e.clientY);
      if (!el || !root.contains(el) || !el.classList.contains('key')) return;
      const n = parseInt(el.dataset.note, 10);
      const cur = held.get(e.pointerId);
      if (n === cur) return;
      const canLatch = state.latch && (mode === 'mute' || mode === 'sustained');
      if (!canLatch) rowOff(mode, cur);
      stealBand(n);
      held.set(e.pointerId, n);
      rowOn(mode, n);
      if (canLatch) perfLatched.add(n);
    });
    const up = (e) => {
      if (!held.has(e.pointerId)) return;
      const n = held.get(e.pointerId);
      held.delete(e.pointerId);
      const canLatch = state.latch && (mode === 'mute' || mode === 'sustained');
      if (canLatch && perfLatched.has(n)) return;
      rowOff(mode, n);
    };
    root.addEventListener('pointerup', up);
    root.addEventListener('pointercancel', up);
  }
  bindRow('stackMute', 'mute');
  bindRow('stackTrig', 'triggered');
  bindRow('stackSus', 'sustained');

  document.getElementById('btnStackReset')?.addEventListener('click', () => {
    flashBtn('btnStackReset');
    sendNoteOn(65, 100);
    setTimeout(() => sendNoteOff(65), 50);
  });
  document.getElementById('btnStackPriority')?.addEventListener('click', () => {
    state.notePriority = !state.notePriority;
    ['btnNotePriority','btnStackPriority'].forEach(id => {
      const b = document.getElementById(id);
      if (!b) return;
      b.classList.toggle('on', state.notePriority);
      b.textContent = 'Last-note priority: ' + (state.notePriority ? 'On' : 'Off');
    });
  });
}

const perfLatched = new Set();
function applyLatchLights() {
  document.querySelectorAll('.key[data-note]').forEach(el => {
    const n = parseInt(el.dataset.note, 10);
    if (perfLatched.has(n)) el.classList.add('active');
  });
}
function modeOfNote(note) {
  for (const m of ['mute', 'triggered', 'sustained']) {
    if ((NOTE_MAPS[m] || []).includes(note)) return m;
  }
  return null;
}
function bandOfNote(note) {
  for (const m of ['mute', 'triggered', 'sustained']) {
    const i = (NOTE_MAPS[m] || []).indexOf(note);
    if (i >= 0) return i;
  }
  return -1;
}
function releaseNote(note) {
  sendNoteOff(note);
  perfLatched.delete(note);
  document.querySelectorAll('.key[data-note="' + note + '"]').forEach(el => el.classList.remove('active'));
}
function releaseAllLatched() {
  [...perfLatched].forEach(releaseNote);
}
function stealBand(note) {
  const band = bandOfNote(note);
  if (band < 0) return;
  [...perfLatched].forEach(n => {
    if (n !== note && bandOfNote(n) === band) releaseNote(n);
  });
}
function syncLatchButtons() {
  ['btnLatch', 'btnStackLatch'].forEach(id => {
    const b = document.getElementById(id);
    if (!b) return;
    b.classList.toggle('on', !!state.latch);
    b.textContent = 'Latch: ' + (state.latch ? 'On' : 'Off');
  });
}
function toggleLatch() {
  state.latch = !state.latch;
  if (!state.latch) [...perfLatched].forEach(releaseNote);
  syncLatchButtons();
  setStatus('Latch ' + (state.latch ? 'on' : 'off'));
}

// External note passthrough (Map External's Track role): a Mute/Trigger/
// Sustain note arriving from a Track-enabled input drives the same
// perfHeld/perfLatched/stealBand machinery as a computer-keyboard key
// press in initPerfComputerKeys() below, just keyed by "which physical
// MIDI note from which port" instead of "which computer key" - and,
// unlike the computer-keyboard handler, not gated to the Keyboard/Stack
// tab being on screen.
function performExternalNoteOn(note, heldKey) {
  const mode = modeOfNote(note);
  if (mode == null || perfHeld.has(heldKey)) return;
  const canLatch = state.latch && (mode === 'mute' || mode === 'sustained');
  if (canLatch && perfLatched.has(note)) { releaseNote(note); return; }
  stealBand(note);
  perfHeld.set(heldKey, { note, mode });
  sendNoteOn(note, 100);
  if (canLatch) perfLatched.add(note);
  document.querySelectorAll('.key[data-note="' + note + '"]').forEach(el => el.classList.add('active'));
}
function performExternalNoteOff(heldKey) {
  if (!perfHeld.has(heldKey)) return;
  const { note, mode } = perfHeld.get(heldKey);
  perfHeld.delete(heldKey);
  const canLatch = state.latch && (mode === 'mute' || mode === 'sustained');
  if (canLatch && perfLatched.has(note)) return;
  releaseNote(note);
}

function initPerfComputerKeys() {
  document.getElementById('btnLatch')?.addEventListener('click', toggleLatch);
  document.getElementById('btnStackLatch')?.addEventListener('click', toggleLatch);
  function fire108() {
    sendNoteOn(108, 100);
    setTimeout(() => sendNoteOff(108), 50);
    setStatus('Step / 108');
  }
  document.getElementById('btnKeyStep')?.addEventListener('click', fire108);
  document.getElementById('btnStackStep')?.addEventListener('click', fire108);
  function down(e) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.repeat) return;
    const tab = activeTab();
    if (tab !== 'keyboard' && tab !== 'stack') return;
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const k = (e.key || '').toLowerCase();
    if (k === 'v') { e.preventDefault(); toggleLatch(); return; }
    if ('zcx'.includes(k) && k.length === 1) return;
    let note = null, mode = null;
    if (tab === 'keyboard') {
      if (state.perfMode === 'step') {
        if (k !== 'a') return;
        note = 108; mode = 'step';
      } else {
        const row = 'asdfghjk';
        if (row.indexOf(k) < 0) return;
        mode = state.perfMode;
        note = NOTE_MAPS[mode][row.indexOf(k)];
      }
    } else {
      for (const m of ['mute', 'triggered', 'sustained']) {
        const idx = PERF_KEY_ROWS[m].indexOf(k);
        if (idx >= 0) { note = NOTE_MAPS[m][idx]; mode = m; break; }
      }
    }
    if (note == null) return;
    e.preventDefault();
    if (perfHeld.has(k)) return;
    const canLatch = state.latch && (mode === 'mute' || mode === 'sustained');
    if (canLatch && perfLatched.has(note)) {
      releaseNote(note);
      return;
    }
    stealBand(note);
    perfHeld.set(k, { note, mode });
    sendNoteOn(note, 100);
    if (canLatch) perfLatched.add(note);
    document.querySelectorAll('.key[data-note="' + note + '"]').forEach(el => el.classList.add('active'));
  }
  function up(e) {
    const k = (e.key || '').toLowerCase();
    if (!perfHeld.has(k)) return;
    const { note, mode } = perfHeld.get(k);
    perfHeld.delete(k);
    const canLatch = state.latch && (mode === 'mute' || mode === 'sustained');
    if (canLatch && perfLatched.has(note)) return;
    releaseNote(note);
  }
  document.addEventListener('keydown', down);
  document.addEventListener('keyup', up);
}

function setPerfMode(mode) {
  const btn = document.querySelector('[data-mode="' + mode + '"]');
  if (btn) btn.click();
}

function flashBtn(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.add('pressed');
  setTimeout(() => el.classList.remove('pressed'), 140);
}

function activeTab() {
  return document.querySelector('.tab.active')?.dataset.tab || 'main';
}

function noteName(n) {
  const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  return names[n % 12] + (Math.floor(n / 12) - 1);
}

function spanRange(a, b) {
  const lo = Math.min(a, b), hi = Math.max(a, b);
  const out = [];
  for (let i = lo; i <= hi; i++) out.push(i);
  return out;
}

function initGlobalResets() {
  document.getElementById('btnGlobalPatternReset').addEventListener('click', () => {
    sendCC(90, 127);
    state.clock.seqStep = 0;
    setStatus('Pattern Reset (CC90)');
    updatePlayheads();
  });
  document.getElementById('btnGlobalClockReset').addEventListener('click', () => {
    sendNoteOn(65, 100);
    setTimeout(() => sendNoteOff(65), 50);
    state.clock.seqStep = 0;
    releaseAllLatched();
    setStatus('Clock Reset (Note 65) — latch cleared');
    updatePlayheads();
  });
}
