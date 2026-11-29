// Sequencer (note/CC grid) and its playback.
// (Classic script: shares one global scope with the other js/*.js files; load order is in index.html.)

// ---------- Sequencer (Note/CC) ----------
// Pulses and block starts/lengths are stored as ABSOLUTE MIDI clock
// ticks (24 ticks/quarter note), not step indices - so changing the
// division below only changes the grid's display/placement
// granularity going forward, never retroactively moves anything
// already placed. 7 base note values x {straight, dotted, triplet} =
// 21 divisions, plus a 22nd freeform entry using the smallest unit the
// clock can express: 1 raw tick. A 64th note is 1.5 ticks - not a
// whole number - so its grid alternates 1/2-tick spacing when rounded
// to the nearest real tick; that's an inherent property of fitting a
// 64th-note grid onto a 24-ppqn clock, not a bug, and it's exactly the
// gap the Free division's 1-tick resolution exists to cover.
const SEQ_BASE_DIVISIONS = [
  { name: '64th', ticks: 1.5 },
  { name: '32nd', ticks: 3 },
  { name: '16th', ticks: 6 },
  { name: '8th', ticks: 12 },
  { name: 'Quarter', ticks: 24 },
  { name: 'Half', ticks: 48 },
  { name: 'Whole', ticks: 96 }
];
const SEQ_DIVISIONS = [];
SEQ_BASE_DIVISIONS.forEach(d => {
  SEQ_DIVISIONS.push({ name: d.name, ticks: d.ticks });
  SEQ_DIVISIONS.push({ name: d.name + ' dotted', ticks: d.ticks * 1.5 });
  SEQ_DIVISIONS.push({ name: d.name + ' triplet', ticks: d.ticks * 2 / 3 });
});
SEQ_DIVISIONS.push({ name: 'Free (1 tick)', ticks: 1 });
const SEQ_TRIGGER_GATE_MS = 30; // fixed short gate for a Trigger/Step pulse's Note Off

const SEQ_CC_TARGETS = [
  { name: 'Drive', cc: 2 },
  { name: 'Output', cc: 7 },
  { name: 'Mix', cc: 8 },
  { name: 'Envelope', cc: 1 },
  { name: 'Env Scale', cc: 70 },
  { name: 'Filter 1 Lvl', cc: 20 },
  { name: 'Filter 2 Lvl', cc: 21 },
  { name: 'Filter 3 Lvl', cc: 22 },
  { name: 'Filter 4 Lvl', cc: 23 },
  { name: 'Filter 5 Lvl', cc: 24 },
  { name: 'Filter 6 Lvl', cc: 25 },
  { name: 'Filter 7 Lvl', cc: 26 },
  { name: 'Filter 8 Lvl', cc: 27 }
];

// Ticks per grid column right now. Snap off forces the finest (1-tick)
// resolution regardless of which division is selected, as a fast
// override rather than requiring you to switch the dropdown to Free.
function seqTicksPerStep() {
  const sq = state.sequencer;
  if (!sq.snap) return 1;
  const d = SEQ_DIVISIONS[sq.divisionIndex] || SEQ_DIVISIONS[6];
  return d.ticks;
}
function seqColToTick(col) {
  return Math.round(col * seqTicksPerStep());
}

function seqBandHasPulse(band, tick) {
  return state.sequencer.bands[band].pulses.includes(tick);
}
function seqBandBlockAt(band, tick) {
  return state.sequencer.bands[band].blocks.find(blk => tick >= blk.start && tick < blk.start + blk.len);
}
function seqCellOccupied(band, tick) {
  return seqBandHasPulse(band, tick) || !!seqBandBlockAt(band, tick);
}

function seqToggleTrigger(band, col) {
  const tick = seqColToTick(col);
  const row = state.sequencer.bands[band];
  const i = row.pulses.indexOf(tick);
  if (i >= 0) { row.pulses.splice(i, 1); renderSeqGrid(); return; }
  if (seqBandBlockAt(band, tick)) { setStatus('That step already holds a Sustain block'); return; }
  row.pulses.push(tick);
  renderSeqGrid();
}

function seqStepRowClick(col) {
  const tick = seqColToTick(col);
  const row = state.sequencer.stepRow;
  const i = row.pulses.indexOf(tick);
  if (i >= 0) row.pulses.splice(i, 1);
  else row.pulses.push(tick);
  renderSeqGrid();
}

function seqSustainClick(band, col, shiftKey, altKey) {
  const sq = state.sequencer;
  const tick = seqColToTick(col);
  const existing = seqBandBlockAt(band, tick);
  if (existing && altKey && !shiftKey) {
    // Option+click focuses an existing block for Option+Left/Right
    // resizing, without removing or resizing it itself.
    sq.focusedBlock = { band: band, kind: 'blocks', start: existing.start };
    renderSeqGrid();
    return;
  }
  if (existing && !shiftKey) {
    // Plain click on an existing block removes it.
    const row = sq.bands[band];
    row.blocks = row.blocks.filter(b => b !== existing);
    sq.pendingBlock = null;
    if (sq.focusedBlock && sq.focusedBlock.kind === 'blocks' && sq.focusedBlock.band === band && sq.focusedBlock.start === existing.start) sq.focusedBlock = null;
    renderSeqGrid();
    return;
  }
  if (shiftKey && sq.pendingBlock && sq.pendingBlock.band === band) {
    const stepTicks = seqTicksPerStep();
    const start = Math.min(sq.pendingBlock.startTick, tick);
    const endTick = Math.max(sq.pendingBlock.startTick, tick);
    const len = (endTick - start) + stepTicks;
    const row = sq.bands[band];
    // Blocked (not overwritten) if the range already holds a Trigger
    // pulse, or a Sustain block that isn't the one we're sizing.
    if (row.pulses.some(p => p >= start && p < start + len)) {
      setStatus('Blocked - range already holds a Trigger'); sq.pendingBlock = null; renderSeqGrid(); return;
    }
    if (row.blocks.some(b => start < b.start + b.len && b.start < start + len)) {
      setStatus('Blocked - range already holds a Sustain block'); sq.pendingBlock = null; renderSeqGrid(); return;
    }
    row.blocks.push({ start: start, len: len });
    sq.pendingBlock = null;
    sq.focusedBlock = { band: band, kind: 'blocks', start: start };
    renderSeqGrid();
    return;
  }
  if (seqBandHasPulse(band, tick)) { setStatus('That step already holds a Trigger'); return; }
  sq.pendingBlock = { band: band, startTick: tick };
  renderSeqGrid();
}

function seqBandMuteBlockAt(band, tick) {
  return state.sequencer.bands[band].muteBlocks.find(blk => tick >= blk.start && tick < blk.start + blk.len);
}

// Mute has no Trigger-equivalent and doesn't interact with Sustain/
// Trigger content at all - it rides on top of a still-live, clock-
// synced pattern rather than taking the band over the way Trigger/
// Sustain do, so placement here only ever checks against other Mute
// blocks on the same band.
function seqMuteClick(band, col, shiftKey, altKey) {
  const sq = state.sequencer;
  const tick = seqColToTick(col);
  const row = sq.bands[band];
  const existing = seqBandMuteBlockAt(band, tick);
  if (existing && altKey && !shiftKey) {
    sq.focusedBlock = { band: band, kind: 'muteBlocks', start: existing.start };
    renderSeqGrid();
    return;
  }
  if (existing && !shiftKey) {
    row.muteBlocks = row.muteBlocks.filter(b => b !== existing);
    sq.pendingBlock = null;
    if (sq.focusedBlock && sq.focusedBlock.kind === 'muteBlocks' && sq.focusedBlock.band === band && sq.focusedBlock.start === existing.start) sq.focusedBlock = null;
    renderSeqGrid();
    return;
  }
  if (shiftKey && sq.pendingBlock && sq.pendingBlock.band === band) {
    const stepTicks = seqTicksPerStep();
    const start = Math.min(sq.pendingBlock.startTick, tick);
    const endTick = Math.max(sq.pendingBlock.startTick, tick);
    const len = (endTick - start) + stepTicks;
    if (row.muteBlocks.some(b => start < b.start + b.len && b.start < start + len)) {
      setStatus('Blocked - range already holds a Mute block'); sq.pendingBlock = null; renderSeqGrid(); return;
    }
    row.muteBlocks.push({ start: start, len: len });
    sq.pendingBlock = null;
    sq.focusedBlock = { band: band, kind: 'muteBlocks', start: start };
    renderSeqGrid();
    return;
  }
  sq.pendingBlock = { band: band, startTick: tick };
  renderSeqGrid();
}

function seqCellClick(band, col, shiftKey, altKey) {
  const sq = state.sequencer;
  if (sq.view === 'mute') { seqMuteClick(band, col, shiftKey, altKey); return; }
  if (sq.mode === 'sustain') seqSustainClick(band, col, shiftKey, altKey);
  else seqToggleTrigger(band, col);
}

// Option+Left/Right grows or shrinks the focused block by one step,
// from whichever end the resize doesn't collide with; blocked (no-op)
// if growth would run into other content on the same band.
function seqResizeFocusedBlock(dir) {
  const sq = state.sequencer;
  const fb = sq.focusedBlock;
  if (!fb) { setStatus('Option+click a block first to focus it'); return; }
  const row = sq.bands[fb.band];
  const list = fb.kind === 'muteBlocks' ? row.muteBlocks : row.blocks;
  const blk = list.find(b => b.start === fb.start);
  if (!blk) { sq.focusedBlock = null; return; }
  const stepTicks = seqTicksPerStep();
  if (dir > 0) {
    const newLen = blk.len + stepTicks;
    const newEnd = blk.start + newLen;
    const collides = list.some(b => b !== blk && blk.start < b.start + b.len && b.start < newEnd);
    if (fb.kind === 'blocks' && row.pulses.some(p => p >= blk.start + blk.len && p < newEnd)) {
      setStatus('Blocked - growing would collide with a Trigger'); return;
    }
    if (collides) { setStatus('Blocked - growing would collide with another block'); return; }
    blk.len = newLen;
  } else {
    const newLen = blk.len - stepTicks;
    if (newLen < stepTicks) { setStatus('Already at minimum length'); return; }
    blk.len = newLen;
  }
  renderSeqGrid();
}

function seqSetView(view) {
  const sq = state.sequencer;
  sq.view = view;
  sq.pendingBlock = null;
  document.getElementById('btnSeqViewTrigSus')?.classList.toggle('on', view === 'trigsus');
  document.getElementById('btnSeqViewMute')?.classList.toggle('on', view === 'mute');
  const modeGroup = document.getElementById('seqModeGroup');
  if (modeGroup) modeGroup.hidden = view === 'mute';
  renderSeqGrid();
  const hint = document.getElementById('seqHint');
  if (hint && view === 'mute') hint.textContent = 'Click a start step, then shift-click an end step in the same band to place a Mute block. Click an existing block to remove it. Mute rides on top of the live pattern - it does not stop the clock.';
  else if (hint) seqSetMode(state.sequencer.mode);
}

function renderSeqGrid() {
  const grid = document.getElementById('seqGrid');
  if (!grid) return;
  const sq = state.sequencer;
  const vis = sq.totalSteps;
  const stepTicks = seqTicksPerStep();
  grid.innerHTML = '';
  grid.style.gridTemplateColumns = `86px repeat(${vis}, var(--cell))`;

  const corner = document.createElement('div');
  corner.className = 'grid-label corner';
  corner.textContent = 'Band';
  grid.appendChild(corner);
  for (let s = 1; s <= vis; s++) {
    const h = document.createElement('div');
    h.className = 'grid-label';
    h.textContent = (s === 1 || s % 8 === 0 || s === vis) ? String(s) : '';
    grid.appendChild(h);
  }

  for (let b = 0; b < 8; b++) {
    const label = document.createElement('div');
    label.className = 'grid-label band band' + b;
    label.textContent = 'Band ' + (b + 1);
    grid.appendChild(label);
    for (let col = 0; col < vis; col++) {
      const tick = seqColToTick(col);
      const cell = document.createElement('div');
      cell.className = 'cell band' + b;
      const expectedKind = sq.view === 'mute' ? 'muteBlocks' : 'blocks';
      if (sq.view === 'mute') {
        const mblk = seqBandMuteBlockAt(b, tick);
        if (mblk) {
          cell.classList.add('on', 'sustain-block', 'mute-block');
          if (mblk.start === tick) cell.classList.add('block-start');
          if (mblk.start + mblk.len <= tick + stepTicks) cell.classList.add('block-end');
          if (sq.focusedBlock && sq.focusedBlock.kind === expectedKind && sq.focusedBlock.band === b && sq.focusedBlock.start === mblk.start) cell.classList.add('focused');
        }
      } else {
        const blk = seqBandBlockAt(b, tick);
        if (seqBandHasPulse(b, tick)) cell.classList.add('on');
        if (blk) {
          cell.classList.add('on', 'sustain-block');
          if (blk.start === tick) cell.classList.add('block-start');
          if (blk.start + blk.len <= tick + stepTicks) cell.classList.add('block-end');
          if (sq.focusedBlock && sq.focusedBlock.kind === expectedKind && sq.focusedBlock.band === b && sq.focusedBlock.start === blk.start) cell.classList.add('focused');
        }
      }
      if (sq.pendingBlock && sq.pendingBlock.band === b && sq.pendingBlock.startTick === tick) cell.classList.add('pending');
      cell.addEventListener('click', (e) => seqCellClick(b, col, e.shiftKey, e.altKey));
      grid.appendChild(cell);
    }
  }

  const stepLabel = document.createElement('div');
  stepLabel.className = 'grid-label band';
  stepLabel.textContent = 'Step';
  grid.appendChild(stepLabel);
  for (let col = 0; col < vis; col++) {
    const tick = seqColToTick(col);
    const cell = document.createElement('div');
    cell.className = 'cell seq-steprow';
    if (sq.stepRow.pulses.includes(tick)) cell.classList.add('on');
    cell.addEventListener('click', () => seqStepRowClick(col));
    grid.appendChild(cell);
  }

  sq.ccLanes.forEach((lane, laneIdx) => {
    const label = document.createElement('div');
    label.className = 'grid-label seq-cc-label';
    const sel = document.createElement('select');
    SEQ_CC_TARGETS.forEach(t => {
      const o = document.createElement('option');
      o.value = t.cc;
      o.textContent = t.name;
      if (t.cc === lane.cc) o.selected = true;
      sel.appendChild(o);
    });
    sel.addEventListener('change', () => { lane.cc = parseInt(sel.value, 10); });
    const rm = document.createElement('button');
    rm.type = 'button';
    rm.textContent = '×';
    rm.title = 'Remove this CC lane';
    rm.addEventListener('click', () => seqRemoveCcLane(laneIdx));
    label.appendChild(sel);
    label.appendChild(rm);
    grid.appendChild(label);
    for (let col = 0; col < vis; col++) {
      const tick = seqColToTick(col);
      const point = lane.points.find(p => p.tick === tick);
      const cell = document.createElement('div');
      cell.className = 'cell seq-cc-cell';
      if (point) { cell.classList.add('on'); cell.title = String(point.value); }
      cell.addEventListener('click', (e) => seqCcCellClick(laneIdx, col, e.shiftKey));
      grid.appendChild(cell);
    }
  });
}

function seqAddCcLane() {
  state.sequencer.ccLanes.push({ cc: SEQ_CC_TARGETS[0].cc, points: [] });
  renderSeqGrid();
}
function seqRemoveCcLane(idx) {
  state.sequencer.ccLanes.splice(idx, 1);
  renderSeqGrid();
}
function seqCcCellClick(laneIdx, col, shiftKey) {
  const lane = state.sequencer.ccLanes[laneIdx];
  if (!lane) return;
  const tick = seqColToTick(col);
  const existingIdx = lane.points.findIndex(p => p.tick === tick);
  if (shiftKey) {
    const cur = existingIdx >= 0 ? lane.points[existingIdx].value : '';
    const input = window.prompt('CC value (0-127), blank to clear:', String(cur));
    if (input == null) return; // cancelled
    if (input.trim() === '') {
      if (existingIdx >= 0) lane.points.splice(existingIdx, 1);
      renderSeqGrid();
      return;
    }
    const v = Math.max(0, Math.min(127, parseInt(input, 10) | 0));
    if (existingIdx >= 0) lane.points[existingIdx].value = v;
    else lane.points.push({ tick: tick, value: v });
    renderSeqGrid();
    return;
  }
  if (existingIdx >= 0) { lane.points.splice(existingIdx, 1); renderSeqGrid(); return; }
  lane.points.push({ tick: tick, value: 100 });
  renderSeqGrid();
}

function seqSetDivision(index) {
  state.sequencer.divisionIndex = Math.max(0, Math.min(SEQ_DIVISIONS.length - 1, index | 0));
  state.sequencer.pendingBlock = null;
  renderSeqGrid();
  setStatus('Division: ' + SEQ_DIVISIONS[state.sequencer.divisionIndex].name);
}

function seqToggleSnap() {
  state.sequencer.snap = !state.sequencer.snap;
  state.sequencer.pendingBlock = null;
  document.getElementById('btnSeqSnap')?.classList.toggle('on', state.sequencer.snap);
  const btn = document.getElementById('btnSeqSnap');
  if (btn) btn.textContent = 'Snap: ' + (state.sequencer.snap ? 'On' : 'Off');
  renderSeqGrid();
}

function seqSetMode(mode) {
  state.sequencer.mode = mode;
  state.sequencer.pendingBlock = null;
  document.getElementById('btnSeqModeTrigger')?.classList.toggle('on', mode === 'trigger');
  document.getElementById('btnSeqModeSustain')?.classList.toggle('on', mode === 'sustain');
  const hint = document.getElementById('seqHint');
  if (hint) hint.textContent = mode === 'sustain'
    ? 'Click a start step, then shift-click an end step in the same band to place a Sustain block. Click an existing block to remove it.'
    : 'Click a step to place or remove a Trigger pulse.';
}

function seqClearAll() {
  const sq = state.sequencer;
  sq.bands.forEach(row => { row.pulses = []; row.blocks = []; row.muteBlocks = []; });
  sq.stepRow.pulses = [];
  sq.ccLanes.forEach(lane => { lane.points = []; });
  sq.pendingBlock = null;
  renderSeqGrid();
  setStatus('Sequencer cleared');
}

// Shared by seqStop() and every other "stop everything" path
// (clockStopDevice, resetTransportAndState, project load) - no status
// message of its own, since those callers set their own.
function seqStopSilent() {
  const sq = state.sequencer;
  sq.running = false;
  sq.activeSustainBands.forEach(b => sendNoteOff(NOTE_MAPS.sustained[b]));
  sq.activeSustainBands = [];
  sq.activeMuteBands.forEach(b => sendNoteOff(NOTE_MAPS.mute[b]));
  sq.activeMuteBands = [];
}
function seqStop() {
  seqStopSilent();
  setStatus('Sequencer stopped');
}

function seqPlay() {
  const sq = state.sequencer;
  sq.running = true;
  if (!state.clock.running) {
    clockPlay(true);
    // clockPlay(true) resets state.clock.tick to 0, but the timer
    // loop's while(c.tick < due) only ever increments tick and THEN
    // calls clockTick() - tick 0 itself is never passed to clockTick(),
    // so step 0 would silently never fire on a fresh Start without this
    // explicit call. Only safe to assume tick is exactly 0 here because
    // we're the one who just started the clock ourselves - joining an
    // already-running clock resyncs naturally at the next real tick.
    seqOnTick();
  }
  setStatus('Sequencer running');
}

// Called once per elapsed MIDI clock tick from clockTick(), same as
// playlistOnTick(). Checks every raw tick against exact tick membership
// rather than gating on a step boundary - necessary because a division
// like 64th-note-straight is 1.5 ticks, not a whole number, so "is this
// tick a step boundary" isn't well-defined the way it would be at a
// fixed integer resolution. Pulses/block edges are always stored as
// already-rounded integer ticks, so a plain membership check is exact.
function seqOnTick() {
  const sq = state.sequencer;
  if (!sq.running) return;
  // A SysEx dump (e.g. from Set Chain) may be physically in flight -
  // see the matching guard in startTimer(). That guard only covers the
  // raw clock byte; without this one, a Sequencer note/CC send landing
  // mid-dump could corrupt it and wedge the MuRF the same way. Skip the
  // whole tick and let a held Sustain/Mute note resync a beat late
  // rather than risk that.
  if (performance.now() < (state.clock.sysexBusyUntil || 0)) return;
  const stepTicks = seqTicksPerStep();
  const cycleTicks = Math.max(1, Math.round(sq.totalSteps * stepTicks));
  const tick = state.clock.tick % cycleTicks;
  const tickMs = 60000 / Math.max(20, state.clock.bpm || 120) / 24;
  const now = state.clock.origin + state.clock.tick * tickMs;

  if (sq.stepRow.pulses.includes(tick)) {
    const note = NOTE_MAPS.step[0];
    sendNoteOn(note, 100, now);
    sendNoteOff(note, now + SEQ_TRIGGER_GATE_MS);
  }
  for (let b = 0; b < 8; b++) {
    const row = sq.bands[b];
    if (row.pulses.includes(tick)) {
      const note = NOTE_MAPS.triggered[b];
      sendNoteOn(note, 100, now);
      sendNoteOff(note, now + SEQ_TRIGGER_GATE_MS);
    }
    row.blocks.forEach(blk => {
      const note = NOTE_MAPS.sustained[b];
      if (blk.start === tick) {
        sendNoteOn(note, 100, now);
        if (!sq.activeSustainBands.includes(b)) sq.activeSustainBands.push(b);
      }
      if (blk.start + blk.len === tick) {
        sendNoteOff(note, now);
        sq.activeSustainBands = sq.activeSustainBands.filter(x => x !== b);
      }
    });
    row.muteBlocks.forEach(blk => {
      const note = NOTE_MAPS.mute[b];
      if (blk.start === tick) {
        sendNoteOn(note, 100, now);
        if (!sq.activeMuteBands.includes(b)) sq.activeMuteBands.push(b);
      }
      if (blk.start + blk.len === tick) {
        sendNoteOff(note, now);
        sq.activeMuteBands = sq.activeMuteBands.filter(x => x !== b);
      }
    });
  }
  sq.ccLanes.forEach(lane => {
    const point = lane.points.find(p => p.tick === tick);
    if (point) sendCC(lane.cc, point.value, now);
  });
}

function initSequencer() {
  document.getElementById('btnSeqViewTrigSus')?.addEventListener('click', () => seqSetView('trigsus'));
  document.getElementById('btnSeqViewMute')?.addEventListener('click', () => seqSetView('mute'));
  document.getElementById('btnSeqModeTrigger')?.addEventListener('click', () => seqSetMode('trigger'));
  document.getElementById('btnSeqModeSustain')?.addEventListener('click', () => seqSetMode('sustain'));
  document.getElementById('btnSeqPlay')?.addEventListener('click', seqPlay);
  document.getElementById('btnSeqStop')?.addEventListener('click', seqStop);
  document.getElementById('btnSeqRecord')?.addEventListener('click', punchOut);
  document.getElementById('btnSeqClearAll')?.addEventListener('click', seqClearAll);
  document.getElementById('btnSeqAddCcLane')?.addEventListener('click', seqAddCcLane);
  const divSel = document.getElementById('seqDivision');
  if (divSel) {
    divSel.innerHTML = '';
    SEQ_DIVISIONS.forEach((d, i) => {
      const o = document.createElement('option');
      o.value = i;
      o.textContent = d.name;
      divSel.appendChild(o);
    });
    divSel.value = String(state.sequencer.divisionIndex);
    divSel.addEventListener('change', () => seqSetDivision(parseInt(divSel.value, 10)));
  }
  document.getElementById('btnSeqSnap')?.addEventListener('click', seqToggleSnap);
  renderSeqGrid();
}
