// Everything sent to the MuRF: CC/PC, transport, notes, SysEx, resets.
// (Classic script: shares one global scope with the other js/*.js files; load order is in index.html.)

function sendCC(cc, value, timestamp) {
  if (state.clock && state.clock.recording && (cc === 90)) recordEvent({ kind: 'cc', cc: 90, val: value | 0 });
  const v = Math.max(0, Math.min(127, value | 0));
  midiSend([0xB0 | midiChannelByte(), cc & 0x7F, v], timestamp);
}

function sendPC(program, timestamp) {
  midiSend([0xC0 | midiChannelByte(), program & 0x7F], timestamp);
}


// Halts the pattern (CC20 = 0). First cancels any Program Change / SysEx still
// waiting on a timer (see timers.js): those must never reach a halted MuRF.
// Returns the names of whatever was cancelled.
function haltPattern() {
  const cancelled = cancelPendingJobs();
  state.clock.halted = true;
  state.clock.haltedAt = performance.now();
  sendCC(20, 0);
  flashBtn('btnHaltPattern');
  setStatus('Halt (CC20 @ 0)' + cancelledNote(cancelled));
  updatePlayheads();
  return cancelled;
}
function cancelledNote(names) {
  return names.length ? ' — cancelled ' + names.join(', ') : '';
}
function pauseAll() {
  clockStopDevice();
  const cancelled = haltPattern();
  flashBtn('btnPauseAll');
  setStatus('Pause all — clock stopped + Halt' + cancelledNote(cancelled));
}
// Shared by Reset All and Reset Lists: stop the transport, flush any
// sounding performance notes, and zero out run-state - everything
// except the actual Halt and (for Reset Lists only) the chain-parking
// Program Change, since those two are the one part where the two
// buttons now deliberately differ.
function resetTransportAndState() {
  clockStopDevice();
  stopClipPlayback();
  midiPanic();
  state.clock.seqStep = 0;
  state.clock.playClip = false;
  if (state.playlist) {
    state.playlist.running = false;
    state.playlist.clipRunning = false;
    state.playlist.patternTick = 0;
    state.playlist.clipTick = 0;
    state.playlist.rowIndex = 0;
    state.playlist.clipIndex = 0;
    state.playlist.armedRow = null;
  }
  if (state.sequencer) seqStopSilent();
}
function resetAll() {
  // No Program Change, ever - this is the general-purpose kill switch,
  // usable mid-performance without a chain in play, and it shouldn't
  // yank the MuRF onto slot 2 just because a chain happens to be set.
  // Reset Lists (below) is the one that re-parks onto the chain's
  // first row - that's the button for "start the chain over."
  state.clock.divPending = false;
  resetTransportAndState();
  const cancelled = haltPattern();
  flashBtn('btnResetAll');
  setStatus('Reset all' + cancelledNote(cancelled));
  updatePlayheads();
  updateClockReadout();
  updateChainChrome();
}
function resetLists() {
  cancelPendingJobs();
  resetTransportAndState();
  let parkingChain = false;
  if (state.playlist && state.playlist.setChain && state.playlist.rowCount) {
    const slot = rowDestSlot(0);
    if (slot != null) {
      parkingChain = true;
      // midiPanic() scheduled 73 note-offs 2 ms apart (~146 ms); Web MIDI sends by
      // timestamp, so an untimestamped send here could jump ahead of them. The PC
      // must land before Halt: Halt only clears via Rate change, Rate CV or MIDI
      // Start/Continue, and a PC into a halted MuRF breaks MIDI. So both go in this
      // one delayed callback, PC first.
      setTimeout(() => { pcToSlot(slot); haltPattern(); }, 160);
    }
  }
  if (!parkingChain) haltPattern();
  document.querySelectorAll('#plPatRows .pl-row, #plClipRows .pl-row').forEach(r => {
    r.classList.remove('now', 'clip-now');
  });
  flashBtn('btnResetLists');
  flashBtn('btnResetListsPl');
  setStatus('Lists reset — clock stopped');
  updatePlayheads();
  updateClockReadout();
  updateChainChrome();
}
function unstickPerfUi() {
  if (typeof perfHeld !== 'undefined') perfHeld.clear();
  document.querySelectorAll('#keyboard .key, #view-stack .key').forEach(el => {
    const n = parseInt(el.dataset.note, 10);
    if (typeof perfLatched !== 'undefined' && perfLatched.has(n)) return;
    el.classList.remove('active');
  });
}
function sendStep108() {
  state.clock.seqStep = (state.clock.seqStep || 0) + 1;
  pulseNote(MURF_NOTE_STEP);
  setStatus('Stop pattern (108)');
  updatePlayheads();
}
function ticksPerStep() {
  const d = CLOCK_DIVS[state.clock.div] || CLOCK_DIVS[10];
  return Math.max(1, d.ticks || TICKS_PER_QUARTER);
}
function followerCol(band) {
  const len = Math.max(1, state.pattern.bands[band].length || 1);
  return ((state.clock.seqStep || 0) % len) + 1;
}
function updatePlayheads() {
  document.querySelectorAll('.cell.playhead').forEach(el => el.classList.remove('playhead'));
  if (!state.follow) return;
  for (let b = 0; b < 8; b++) {
    const col = followerCol(b);
    const cell = document.querySelector('.cell[data-band="' + b + '"][data-step="' + col + '"]');
    if (cell) cell.classList.add('playhead');
  }
}
function setFollow(on) {
  state.follow = !!on;
  document.body.classList.toggle('following', state.follow);
  const btn = document.getElementById('btnFollow');
  if (btn) {
    btn.classList.toggle('on', state.follow);
    btn.textContent = state.follow ? 'Follow: On' : 'Follow: Off';
  }
  if (state.follow) {
    state.seqWrite = false;
    const sw = document.getElementById('btnSeqWrite');
    if (sw) { sw.classList.remove('on'); sw.textContent = 'Seq write: Off'; }
  }
  buildGrid();
  updatePlayheads();
  setStatus(state.follow ? 'Step follower on — grid locked' : 'Step follower off');
}
function sendNoteOn(note, vel = 100, timestamp) {
  if (state.clock && state.clock.recording) recordEvent({ kind: 'on', note: note & 0x7F, vel: vel & 0x7F });
  midiSend([0x90 | midiChannelByte(), note & 0x7F, vel & 0x7F], timestamp);
}

function sendNoteOff(note, timestamp) {
  if (state.clock && state.clock.recording) recordEvent({ kind: 'off', note: note & 0x7F });
  midiSend([0x80 | midiChannelByte(), note & 0x7F, 0], timestamp);
}
// The MuRF takes two command notes as a short pulse: Step (advance the
// pattern, or stop it) and reset-the-pattern-clock.
function pulseNote(note, vel = 100) {
  sendNoteOn(note, vel);
  setTimeout(() => sendNoteOff(note), MURF_COMMAND_GATE_MS);
}
function midiPanic() {
  if (state.output) {
    const ch = midiChannelByte();
    const t0 = performance.now();
    for (let n = 36; n <= 108; n++) {
      midiSend([0x80 | ch, n, 0], t0 + (n - 36) * 2, true);
    }
  }
  perfHeld.clear();
  perfLatched.clear();
  document.querySelectorAll('#keyboard .key.active, #view-stack .key.active').forEach(el => el.classList.remove('active'));
}

function trimSysex(bytes) {
  const a = bytes instanceof Uint8Array ? Array.from(bytes) : Array.from(bytes || []);
  const start = a.indexOf(0xF0);
  const end = a.indexOf(0xF7, start >= 0 ? start : 0);
  if (start >= 0 && end > start) return new Uint8Array(a.slice(start, end + 1));
  return bytes instanceof Uint8Array ? bytes : new Uint8Array(a);
}
function sendSysex(bytes) {
  if (!state.output) {
    setStatus('No MIDI port selected');
    return;
  }
  const trimmed = trimSysex(bytes);
  // Physical transmission at 31250 baud is ~0.32ms/byte; budget ~1ms/byte
  // plus a flat margin and hold off sending clock ticks until then - see
  // the matching comment in startTimer().
  state.clock.sysexBusyUntil = performance.now() + trimmed.length + 50;
  if (midiSend(trimmed)) setStatus('SysEx sent');
}
