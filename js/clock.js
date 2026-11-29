// Transport clock: divisions, tempo, clips recording/playback, Division hold.
// (Classic script: shares one global scope with the other js/*.js files; load order is in index.html.)

const CLOCK_DIVS = [
  { name: '4 bars', cc: 3, ticks: 384 },
  { name: '3 bars', cc: 9, ticks: 288 },
  { name: '2 bars', cc: 16, ticks: 192 },
  { name: 'dotted whole', cc: 22, ticks: 144 },
  { name: 'whole', cc: 29, ticks: 96 },
  { name: 'dotted half', cc: 35, ticks: 72 },
  { name: 'whole triplet', cc: 41, ticks: 64 },
  { name: 'half', cc: 48, ticks: 48 },
  { name: 'dotted quarter', cc: 54, ticks: 36 },
  { name: 'half triplet', cc: 61, ticks: 32 },
  { name: 'quarter', cc: 67, ticks: 24 },
  { name: 'dotted 8th', cc: 73, ticks: 18 },
  { name: 'quarter triplet', cc: 80, ticks: 16 },
  { name: '8th', cc: 86, ticks: 12 },
  { name: 'dotted 16th', cc: 93, ticks: 9 },
  { name: '16th', cc: 99, ticks: 6 },
  { name: 'dotted 32nd', cc: 105, ticks: 4 },
  { name: '32nd', cc: 112, ticks: 3 },
  { name: 'dotted 64th', cc: 118, ticks: 2 },
  { name: '64th', cc: 124, ticks: 1 }
];
// Lowest CC9 value of each division's range, in CLOCK_DIVS order, straight
// from the MuRF manual (4 bars is 0-6, 3 bars is 7-12, ... 64th is 122-127).
// The cc in CLOCK_DIVS is a representative value inside the same range.
const DIV_CC_LOWER = [0, 7, 13, 20, 26, 33, 39, 45, 52, 58, 65, 71, 77, 84, 90, 97, 103, 109, 116, 122];
function divisionIndexForCC(v) {
  v = Math.max(0, Math.min(127, v | 0));
  let i = 0;
  while (i + 1 < DIV_CC_LOWER.length && v >= DIV_CC_LOWER[i + 1]) i++;
  return i;
}
const DIV_STRAIGHT = [0, 1, 2, 4, 7, 10, 13, 15, 17, 19];
const DIV_DOTTED = [3, 5, 8, 11, 14, 16, 18, 6, 9, 12];
const DIV_BANK_NAMES = ['Straight', 'Dotted/trip', 'Custom'];
function defaultCustomDivs() { return DIV_STRAIGHT.slice(); }

function recordEvent(ev) {
  const c = state.clock;
  if (!c.recording) return;
  if (c.take.length >= 10000) { punchOut(); setStatus('Clip hit 10k events'); return; }
  ev.t = c.tick;
  c.take.push(ev);
}
function sendRT(b) {
  midiSend([b]);
}
function longestBand() {
  return Math.max(...state.pattern.bands.map(b => b.length || 1));
}
function clipDurationTicks(clip) {
  if (!clip) return 0;
  if (clip.bars && clip.bars > 0) return clip.bars * 96;
  let maxT = 0;
  (clip.events || []).forEach(ev => { if (ev.t > maxT) maxT = ev.t; });
  return Math.max(maxT, 96);
}
function updateClipProgress() {
  const c = state.clock;
  const bar = document.getElementById('clipProgressBar');
  const read = document.getElementById('clipProgressRead');
  const recFixed = c.recording && c.clipBars > 0;
  const recLen = recFixed ? c.clipBars * 96 : 0;
  const playLen = c.playClip && c.clip ? clipDurationTicks(c.clip) : 0;
  const len = recFixed ? recLen : playLen;
  const active = recFixed || c.playClip;
  const t = active ? c.tick : 0;
  const pct = len ? Math.max(0, Math.min(100, (t / len) * 100)) : 0;
  if (bar) bar.style.width = (active ? pct : 0) + '%';
  if (read) {
    if (recFixed) read.textContent = (t / 96).toFixed(2) + ' / ' + c.clipBars.toFixed(2) + ' bars rec';
    else if (!c.clip) read.textContent = 'clip —';
    else {
      const bars = (t / 96);
      const total = (playLen || 96) / 96;
      read.textContent = (c.playClip ? bars.toFixed(2) : '0.00') + ' / ' + total.toFixed(2) + ' bars';
    }
  }
}
function updateClockReadout() {
  const c = state.clock;
  const d = CLOCK_DIVS[c.div] || CLOCK_DIVS[15];
  const steps = longestBand();
  const q = (steps * d.ticks) / 24;
  const bars = q / 4;
  const el = document.getElementById('clockReadout');
  if (el) el.textContent = steps + ' steps × ' + d.name + ' = ' + (Number.isInteger(bars) ? bars : bars.toFixed(2)) + ' bars @ ' + c.bpm;
  const arm = document.getElementById('btnClockArm');
  if (arm) { arm.classList.toggle('on', c.armed); arm.textContent = 'Clock'; }
  const rec = document.getElementById('btnRecord');
  if (rec) { rec.classList.toggle('on', c.recArm || c.recording); rec.textContent = c.recording ? 'REC' : (c.recArm ? 'Arm' : 'Rec'); }
  const seqRec = document.getElementById('btnSeqRecord');
  if (seqRec) { seqRec.classList.toggle('on', c.recArm || c.recording); seqRec.textContent = c.recording ? 'REC' : (c.recArm ? 'Arm' : 'Rec'); }
  const pc = document.getElementById('btnPlayClip');
  if (pc) pc.classList.toggle('on', c.playClip);
  const pl = document.getElementById('btnPlay');
  if (pl) pl.classList.toggle('on', c.running);
  document.getElementById('btnClipLoop')?.classList.toggle('on', c.clipMode === 'loop');
  document.getElementById('btnClipOnce')?.classList.toggle('on', c.clipMode === 'once');
  document.getElementById('btnClipHalt')?.classList.toggle('on', c.clipMode === 'halt');
  updateClipProgress();
}
function setClockArmed(on) {
  const c = state.clock;
  c.armed = !!on;
  sendCC(89, c.armed ? 127 : 0);
  const tog = document.getElementById('togClockSync');
  if (tog) tog.classList.toggle('on', c.armed);
  updateClockReadout();
}
function toggleClockArm() {
  setClockArmed(!state.clock.armed);
  setStatus(state.clock.armed ? 'Clock Sync on' : 'Clock Sync off');
}
function armClockOn() {
  if (!state.clock.armed) setClockArmed(true);
}
function bumpBpm(delta) {
  const next = Math.max(20, Math.min(300, (state.clock.bpm || 120) + delta));
  applyBpm(next);
}
function applyBpm(next) {
  next = Math.max(20, Math.min(300, next | 0));
  state.clock.bpm = next;
  const box = document.getElementById('bpmBox');
  if (box) box.value = next;
  const clipBpm = document.getElementById('clipBpmBox');
  if (clipBpm && !state.clock.clip) clipBpm.value = next;
  if (state.clock.running) {
    const c = state.clock;
    if (c.origin != null) {
      const tickMs = 60000 / Math.max(20, next) / 24;
      c.origin = performance.now() - (c.tick || 0) * tickMs;
    }
    startTimer();
  }
  recordEvent({ kind: 'bpm', val: next });
  updateClockReadout();
  setStatus('BPM ' + next);
}
function applyDivision() {
  state.clock.divPending = false;
  const d = CLOCK_DIVS[state.clock.div];
  if (d) {
    sendCC(9, d.cc);
    recordEvent({ kind: 'cc', cc: 9, val: d.cc });
  }
  updateClockReadout();
  if (state.follow) updatePlayheads();
  releaseAllLatched();
  if (typeof unstickPerfUi === 'function') unstickPerfUi();
}
// A Division set from outside (Map External) isn't always safe to send
// the moment it arrives: CC9 only acts as a divider once real clock
// ticks have been flowing for a moment (see DIVISION_LOCK_DELAY_MS), a
// halted MuRF shouldn't be sent to, and anything landing in the middle
// of a SysEx dump can corrupt it. So the screen follows immediately but
// the CC9 is held until all of that is clear, then sent once. A newer
// value replaces a held one, and a manual pick (applyDivision) cancels it.
let divisionFlushTimer = null;
function divisionSendBlocker() {
  const c = state.clock;
  if (!c.running) return 'the clock is stopped';
  if (c.halted) return 'the MuRF is halted';
  if (setChainBusy || dumpQueueBusy || performance.now() < (c.sysexBusyUntil || 0)) return 'a pattern dump is going out';
  if (performance.now() - (c.playStartedAt || 0) < DIVISION_LOCK_DELAY_MS) return 'the clock only just started';
  return null;
}
function flushPendingDivision() {
  const c = state.clock;
  if (!c.divPending) { clearInterval(divisionFlushTimer); divisionFlushTimer = null; return; }
  if (divisionSendBlocker()) return;
  applyDivision();
  setStatus('Division ' + (CLOCK_DIVS[c.div] || {}).name + ' sent');
}
function requestDivision(i) {
  const c = state.clock;
  if (i === c.div && !c.divPending) return;
  c.div = i;
  const sel = document.getElementById('divSelect');
  if (sel) sel.value = String(i);
  const why = state.output ? divisionSendBlocker() : null;
  if (!why) { applyDivision(); return; }
  c.divPending = true;
  updateClockReadout();
  setStatus('Division ' + CLOCK_DIVS[i].name + ' held - ' + why + '. It sends once that clears.');
  if (!divisionFlushTimer) divisionFlushTimer = setInterval(flushPendingDivision, 100);
}
function currentBankSlots() {
  const b = state.clock.bank || 0;
  if (b === 1) return DIV_DOTTED;
  if (b === 2) return (state.clock.customDivs && state.clock.customDivs.length === 10)
    ? state.clock.customDivs : defaultCustomDivs();
  return DIV_STRAIGHT;
}
function updateBankLabel() {
  const el = document.getElementById('divBankLabel');
  if (el) el.textContent = DIV_BANK_NAMES[state.clock.bank || 0];
}
function setDivisionIndex(i, announce) {
  i = Math.max(0, Math.min(CLOCK_DIVS.length - 1, i | 0));
  state.clock.div = i;
  const sel = document.getElementById('divSelect');
  if (sel) sel.value = String(i);
  applyDivision();
  if (announce) {
    const d = CLOCK_DIVS[i];
    setStatus((DIV_BANK_NAMES[state.clock.bank] || 'Div') + ' → ' + (d ? d.name : i));
  }
}
function jumpBankSlot(slot) {
  const list = currentBankSlots();
  const idx = list[slot];
  if (idx == null) return;
  setDivisionIndex(idx, true);
}
function cycleDivBank() {
  state.clock.bank = ((state.clock.bank || 0) + 1) % 3;
  updateBankLabel();
  setStatus('Division bank: ' + DIV_BANK_NAMES[state.clock.bank]);
}
function mapCustomSlot(slot) {
  if (!state.clock.customDivs || state.clock.customDivs.length !== 10) {
    state.clock.customDivs = defaultCustomDivs();
  }
  state.clock.customDivs[slot] = state.clock.div;
  state.clock.bank = 2;
  updateBankLabel();
  const d = CLOCK_DIVS[state.clock.div];
  const key = slot === 9 ? '0' : String(slot + 1);
  setStatus('Custom ⌘' + key + ' → ' + (d ? d.name : state.clock.div));
}
function fireClipAtTick(t) {
  const c = state.clock;
  if (!c.clip || !c.clip.events) return;
  c.clip.events.forEach(ev => { if (ev.t === t) playClipEvent(ev); });
}
function finishClipNatural() {
  const c = state.clock;
  const mode = c.clipMode || 'loop';
  if (mode === 'loop') {
    c.tick = 0;
    fireClipAtTick(0);
    updateClipProgress();
    return;
  }
  stopClipPlayback();
  if (mode === 'halt') {
    haltPattern();
    clockStopDevice();
    setClockArmed(false);
    setStatus('Clip ended — Halt + clock stopped');
  } else {
    setStatus('Clip ended — clock still running');
  }
}
function clockTick() {
  const c = state.clock;
  if (!c.running) return;
  if (!c.halted) {
    const tps = ticksPerStep();
    if (tps && c.tick % tps === 0) {
      c.seqStep = (c.seqStep || 0) + 1;
      if (state.follow) updatePlayheads();
    }
  }
  const led = document.getElementById('beatLed');
  if (led) led.classList.toggle('on', c.running && (c.tick % 24) < 2);
  if (c.playClip && c.clip) {
    fireClipAtTick(c.tick);
    const len = clipDurationTicks(c.clip);
    if (len && c.tick >= len) finishClipNatural();
    else updateClipProgress();
  }
  if (c.recording) {
    updateClipProgress();
    if (c.clipBars > 0 && c.tick >= c.clipBars * 96) {
      punchOut();
      haltPattern();
      clockStopDevice();
      setStatus('Fixed take ended — Halt');
    } else if (c.tick > 24 * 24 * 64) punchOut();
  }
  if (typeof playlistOnTick === 'function') playlistOnTick();
  if (typeof seqOnTick === 'function') seqOnTick();
}
function lightPerfNote(note, on) {
  document.querySelectorAll('.key[data-note="' + note + '"]').forEach(el => {
    el.classList.toggle('active', !!on);
  });
}
function playClipEvent(ev) {
  if (ev.kind === 'on') {
    if (state.output) state.output.send([0x90 | midiChannelByte(), ev.note, ev.vel || 100]);
    lightPerfNote(ev.note, true);
  }
  else if (ev.kind === 'off') {
    if (state.output) state.output.send([0x80 | midiChannelByte(), ev.note, 0]);
    lightPerfNote(ev.note, false);
  }
  else if (ev.kind === 'start') { if ((ev.t || 0) !== 0) { sendRT(0xFA); releaseAllLatched(); } }
  else if (ev.kind === 'cont') { if ((ev.t || 0) !== 0) { sendRT(0xFB); releaseAllLatched(); } }
  else if (ev.kind === 'stop') { if ((ev.t || 0) !== 0) sendRT(0xFC); }
  else if (ev.kind === 'bpm') {
    applyBpm(ev.val);
  }
  else if (ev.kind === 'cc') {
    sendCC(ev.cc, ev.val);
    const names = { 85: 'LFO', 86: 'Bass/Mid', 87: 'Bypass', 68: 'Staccato', 89: 'Clock Sync', 9: 'Rate' };
    if (names[ev.cc]) setStatus('Clip sent ' + names[ev.cc] + ' ' + ev.val);
    if (ev.cc === 9) {
      const i = CLOCK_DIVS.findIndex(d => d.cc === ev.val);
      if (i >= 0) {
        state.clock.div = i;
        const s = document.getElementById('divSelect');
        if (s) s.value = String(i);
        updateClockReadout();
      }
    }
    const map = { 86: 'togFreq', 85: 'togLfo', 87: 'togBypass', 68: 'togStaccato', 89: 'togClockSync' };
    const id = map[ev.cc];
    if (id) {
      const tog = document.getElementById(id);
      if (tog) tog.classList.toggle('on', ev.val >= 64);
    }
    if (ev.cc === 89) state.clock.armed = ev.val >= 64;
  }
}
function sendClockAt(when) {
  if (!state.clock.running || !state.clock.armed) return;
  // startTimer()'s internal loop already never reaches this call while
  // a SysEx dump is in flight (it resyncs f8Sent instead) - this check
  // is the one that actually matters for the externally-relayed clock
  // path (onExternalClockMessage), which calls straight in per real
  // tick with no equivalent of its own. Same risk either way: an F8
  // landing mid-dump can corrupt it and wedge the MuRF's receiver.
  if (performance.now() < (state.clock.sysexBusyUntil || 0)) return;
  if (state.output) { try { state.output.send([0xF8], when); } catch (e) {} }
}
function startTimer() {
  stopTimer();
  const c = state.clock;
  // Externally clocked: ticks are driven one at a time by incoming
  // MIDI Clock bytes (see onExternalClockMessage), not by a local
  // timer - and nothing should be sent to the MuRF off of this timer
  // either, since clock/rate for it is coming from Tap/Step or Rate CV
  // instead of MIDI in that setup.
  if (c.source === 'external') return;
  if (c.origin == null) {
    c.origin = performance.now();
    c.f8Sent = c.tick || 0;
  }
  const loop = (now) => {
    if (!c.running) return;
    const tickMs = 60000 / Math.max(20, c.bpm) / 24;
    const due = Math.max(0, Math.floor((now - c.origin) / tickMs));
    let guard = 0;
    while (c.tick < due && guard++ < 96) {
      c.tick++;
      clockTick();
    }
    if (c.f8Sent == null) c.f8Sent = 0;
    if (now < (c.sysexBusyUntil || 0)) {
      // A SysEx dump is (probably) still physically transmitting -
      // don't interleave clock bytes into it. There's no guaranteed-
      // correct handling of that at the browser/interface level, and a
      // corrupted SysEx can wedge the MuRF's receiver until it's
      // physically bypassed. Quietly resync after, same as a stall,
      // rather than risk that.
      c.f8Sent = due;
    } else if (due - c.f8Sent > 8) {
      // A real stall (tab backgrounded, screen locked, etc.) - don't
      // blast the backlog at the device as a burst, just resync.
      c.f8Sent = due;
    } else {
      while (c.f8Sent < due) {
        sendClockAt(c.origin + c.f8Sent * tickMs);
        c.f8Sent++;
      }
    }
    c.raf = requestAnimationFrame(loop);
  };
  c.raf = requestAnimationFrame(loop);
}
function stopTimer() {
  if (state.clock.timer) { clearInterval(state.clock.timer); state.clock.timer = null; }
  if (state.clock.raf) { cancelAnimationFrame(state.clock.raf); state.clock.raf = null; }
}
function clockPlay(fromStart, opts) {
  const c = state.clock;
  // skipArm: used when Start/Continue arrives from an external clock
  // we're following - that source is explicitly not MIDI Clock Sync
  // (CC89 stays off so the MuRF's own Tap/Step/Rate-CV clocking is
  // undisturbed), so this must not auto-arm it the way a manual
  // Play/Continue press does.
  if (!(opts && opts.skipArm)) armClockOn();
  c.running = true;
  c.playStartedAt = performance.now();
  if (fromStart) {
    c.tick = 0;
    c.seqStep = 0;
    c.halted = false;
    c.origin = performance.now();
    c.f8Sent = 0;
  } else {
    c.halted = false;
    const tickMs = 60000 / Math.max(20, c.bpm || 120) / 24;
    c.origin = performance.now() - (c.tick || 0) * tickMs;
    c.f8Sent = c.tick || 0;
  }
  if (c.recArm && !c.recording && !c.playClip) {
    c.recording = true;
    c.take = [];
  }
  if (fromStart) sendRT(0xFA); else sendRT(0xFB);
  releaseAllLatched();
  startTimer();
  updateClockReadout();
  setStatus(fromStart ? 'Play' : 'Continue');
  if (typeof playlistOnPlay === 'function') playlistOnPlay(fromStart);
}
function startClipPlayback() {
  const c = state.clock;
  if (!c.clip || !c.clip.events) { setStatus('No take loaded'); return; }
  c.playClip = true;
  if (c.clip.bpm) applyBpm(c.clip.bpm);
  armClockOn();
  clockPlay(true);
  fireClipAtTick(0);
  updateClipProgress();
  setStatus('Playing clip (' + (c.clipMode || 'loop') + ')');
}
function stopClipPlayback() {
  const c = state.clock;
  c.playClip = false;
  updateClockReadout();
  setStatus('Clip stopped');
}
function clockStopDevice() {
  const c = state.clock;
  c.running = false;
  stopTimer();
  sendRT(0xFC);
  if (c.recording) recordEvent({ kind: 'stop' });
  updateClockReadout();
  setStatus('Clock stop');
  if (state.playlist) {
    state.playlist.running = false;
    state.playlist.clipRunning = false;
  }
  if (state.sequencer && typeof seqStopSilent === 'function') seqStopSilent();
  if (typeof releaseClipHeld === 'function') releaseClipHeld();
}
function punchOut() {
  const c = state.clock;
  if (!c.recording) { c.recArm = !c.recArm; updateClockReadout(); setStatus(c.recArm ? 'Rec armed' : 'Rec off'); return; }
  c.recording = false; c.recArm = false;
  c.clip = { bpm: c.bpm, bars: c.clipBars || 0, events: c.take.slice() };
  updateClockReadout();
  setStatus('Take in memory — Save take on Clips tab (' + c.clip.events.length + ' events)');
}
function loadClockClips() {
  try { state.clock.clips = JSON.parse(localStorage.getItem('murf-clips') || '{}'); } catch (e) { state.clock.clips = {}; }
}
function writeClockClips() {
  localStorage.setItem('murf-clips', JSON.stringify(state.clock.clips));
}
function refreshClipSelect() {
  const sel = document.getElementById('clipSelect');
  if (!sel) return;
  const keep = sel.value;
  sel.innerHTML = '<option value="">— clips —</option>';
  Object.keys(state.clock.clips).sort().forEach(n => {
    const o = document.createElement('option'); o.value = n; o.textContent = n; sel.appendChild(o);
  });
  if (keep) sel.value = keep;
}

function initClock() {
  loadClockClips();
  const sel = document.getElementById('divSelect');
  if (sel && !sel.options.length) {
    CLOCK_DIVS.forEach((d, i) => {
      const o = document.createElement('option');
      o.value = i; o.textContent = d.name;
      sel.appendChild(o);
    });
    sel.value = '15';
    state.clock.div = 15;
  }
  sel?.addEventListener('change', () => { state.clock.div = parseInt(sel.value, 10); applyDivision(); });
  sel?.addEventListener('keydown', (e) => {
    if (/^[0-9]$/.test(e.key) && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      e.stopPropagation();
    }
  });
  updateBankLabel();
  const bpmBox = document.getElementById('bpmBox');
  const commitBpm = () => {
    if (!bpmBox) return;
    applyBpm(parseInt(bpmBox.value, 10) || 120);
  };
  bpmBox?.addEventListener('change', commitBpm);
  bpmBox?.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); commitBpm(); bpmBox.blur(); }
  });
  document.getElementById('btnClockArm')?.addEventListener('click', () => toggleClockArm());
  document.getElementById('btnExtRelay')?.addEventListener('click', () => setExtRelayToOutput(!state.clock.relayToOutput));
  document.getElementById('btnPlay')?.addEventListener('click', () => clockPlay(true));
  document.getElementById('btnContinue')?.addEventListener('click', () => clockPlay(false));
  document.getElementById('btnClockStop')?.addEventListener('click', clockStopDevice);
  document.getElementById('btnPauseAll')?.addEventListener('click', pauseAll);
  document.getElementById('btnResetAll')?.addEventListener('click', resetAll);
  document.getElementById('btnHaltPattern')?.addEventListener('click', haltPattern);
  document.getElementById('btnStopPattern')?.addEventListener('click', () => { sendStep108(); flashBtn('btnStopPattern'); });
  document.getElementById('btnRecord')?.addEventListener('click', punchOut);
  document.getElementById('btnPlayClip')?.addEventListener('click', () => {
    if (state.clock.playClip) stopClipPlayback();
    else startClipPlayback();
  });
  const setClipMode = (mode) => {
    state.clock.clipMode = mode;
    updateClockReadout();
    setStatus('Clip mode: ' + (mode === 'halt' ? 'Once + Halt' : mode === 'once' ? 'Once' : 'Loop'));
  };
  document.getElementById('btnClipLoop')?.addEventListener('click', () => setClipMode('loop'));
  document.getElementById('btnClipOnce')?.addEventListener('click', () => setClipMode('once'));
  document.getElementById('btnClipHalt')?.addEventListener('click', () => setClipMode('halt'));
  const barsBox = document.getElementById('clipBarsBox');
  barsBox?.addEventListener('change', () => {
    state.clock.clipBars = Math.max(0, Math.min(64, parseInt(barsBox.value, 10) || 0));
    barsBox.value = state.clock.clipBars;
    setStatus(state.clock.clipBars ? ('Rec length ' + state.clock.clipBars + ' bars') : 'Rec length free');
  });
  barsBox?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      barsBox.blur();
    }
  });
  document.getElementById('btnTapTempo')?.addEventListener('click', () => {
    const now = performance.now();
    const c = state.clock;
    if (now - c.lastTap > 2000) c.taps = [];
    c.taps.push(now); c.lastTap = now;
    if (c.taps.length >= 2) {
      const spans = [];
      for (let i = 1; i < c.taps.length; i++) spans.push(c.taps[i] - c.taps[i - 1]);
      const avg = spans.reduce((a,b)=>a+b,0) / spans.length;
      c.bpm = Math.max(20, Math.min(300, Math.round(60000 / avg)));
      const box = document.getElementById('bpmBox');
      if (box) box.value = c.bpm;
      if (c.running) startTimer();
      updateClockReadout();
    }
  });
  document.getElementById('btnSaveClip')?.addEventListener('click', () => {
    if (!state.clock.clip) { setStatus('No take to save'); return; }
    openNameModal('clip', name => {
      state.clock.clips[name] = state.clock.clip;
      writeClockClips();
      refreshClipSelect();
      document.getElementById('clipSelect').value = name;
      setStatus('Saved clip ' + name);
    });
  });
  document.getElementById('btnLoadClip')?.addEventListener('click', () => {
    const name = document.getElementById('clipSelect').value;
    const clip = name && state.clock.clips[name];
    if (!clip) { setStatus('Pick a clip'); return; }
    state.clock.clip = clip;
    const box = document.getElementById('clipBpmBox');
    if (box) box.value = clip.bpm || state.clock.bpm;
    setStatus('Loaded clip ' + name + ' (recorded @ ' + (clip.bpm || '?') + ')');
  });
  document.getElementById('clipBpmBox')?.addEventListener('change', e => {
    if (!state.clock.clip) return;
    state.clock.clip.bpm = Math.max(20, Math.min(300, parseInt(e.target.value, 10) || 120));
  });
  document.getElementById('btnDeleteClip')?.addEventListener('click', () => {
    const name = document.getElementById('clipSelect').value;
    if (!name) return;
    openConfirm('Delete clip “' + name + '”?', () => {
      delete state.clock.clips[name];
      writeClockClips();
      refreshClipSelect();
      setStatus('Deleted clip ' + name);
    });
  });
  document.getElementById('btnClDeleteAllLib')?.addEventListener('click', () => {
    openConfirm('Clear the in-app pattern library? iCloud files will not be deleted.', () => {
      writeLibrary({});
      refreshLibrarySelect();
      setStatus('Library cleared (iCloud files unchanged)');
    });
  });

  function collectProject() {
    const p = state.playlist || {};
    return {
      v: 2,
      pattern: {
        slot: state.pattern.slot,
        lfo: state.pattern.lfo,
        bands: state.pattern.bands.map(b => ({ length: b.length, steps: [...b.steps] }))
      },
      panel: snapshotPanel(),
      perfMode: state.perfMode,
      notePriority: !!state.notePriority,
      latch: !!state.latch,
      visibleSteps: state.visibleSteps || 64,
      bpm: state.clock.bpm,
      div: state.clock.div,
      clipMode: state.clock.clipMode || 'loop',
      clipBars: state.clock.clipBars || 0,
      clips: state.clock.clips,
      clipName: document.getElementById('clipSelect')?.value || '',
      library: JSON.parse(localStorage.getItem('murf-pattern-library') || '{}'),
      rows: JSON.parse(localStorage.getItem('murf-rows') || '{}'),
      lists: (typeof loadListLibrary === 'function') ? loadListLibrary() : {},
      playlist: (typeof snapshotPlaylist === 'function') ? snapshotPlaylist() : null,
      digits: loadDigitMap(),
      divBank: state.clock.bank || 0,
      customDivs: (state.clock.customDivs || defaultCustomDivs()).slice(),
      remoteMappings: state.remoteMappings,
      midiInputRoles: state.midiInputRoles,
      midiOutputRoles: state.midiOutputRoles
    };
  }
  function applyProject(p) {
    if (!p || typeof p !== 'object') throw new Error('not an object');
    const errs = [];
    const tally = { n: 0 };
    try {
      if (p.pattern && p.pattern.bands) {
        state.pattern.slot = p.pattern.slot || 12;
        state.pattern.lfo = p.pattern.lfo || 0;
        state.pattern.bands = p.pattern.bands.map(b => ({ length: b.length || 1, steps: new Set(b.steps || []) }));
      }
    } catch (e) { errs.push('pattern'); }
    try { if (p.panel) applyPanel(p.panel); } catch (e) { errs.push('panel'); }
    try {
      if (p.bpm) { state.clock.bpm = p.bpm; const b = document.getElementById('bpmBox'); if (b) b.value = p.bpm; }
      if (p.div != null) { state.clock.div = p.div; const s = document.getElementById('divSelect'); if (s) s.value = String(p.div); }
    } catch (e) { errs.push('clock'); }
    try {
      if (p.clips) { state.clock.clips = mergeNamed(state.clock.clips, p.clips, tally); writeClockClips(); refreshClipSelect(); }
      if (p.clipName && state.clock.clips[p.clipName]) {
        state.clock.clip = state.clock.clips[p.clipName];
        const sel = document.getElementById('clipSelect'); if (sel) sel.value = p.clipName;
      }
    } catch (e) { errs.push('clips'); }
    try { if (p.library) writeLibrary(mergeNamed(loadLibrary(), p.library, tally)); } catch (e) { errs.push('library'); }
    try {
      if (p.rows) {
        let cur = {};
        try { cur = JSON.parse(localStorage.getItem('murf-rows') || '{}'); } catch (e) {}
        localStorage.setItem('murf-rows', JSON.stringify(mergeNamed(cur, p.rows, tally)));
      }
    } catch (e) { errs.push('rows'); }
    try { if (p.digits) { writeDigitMap(Object.assign({}, loadDigitMap(), p.digits)); applyKbdHints(); } } catch (e) { errs.push('digits'); }
    try {
      if (p.remoteMappings) state.remoteMappings = Object.assign({}, state.remoteMappings, p.remoteMappings);
      if (p.midiInputRoles) state.midiInputRoles = Object.assign({}, state.midiInputRoles, p.midiInputRoles);
      if (p.midiOutputRoles) state.midiOutputRoles = Object.assign({}, state.midiOutputRoles, p.midiOutputRoles);
      if (p.remoteMappings || p.midiInputRoles || p.midiOutputRoles) {
        saveRemoteMappings();
        saveMidiRoles();
        const anySync = Object.values(state.midiInputRoles).some(r => r && r.sync);
        setClockSource(anySync ? 'external' : 'internal');
        if (isMidiTabActive()) renderMidiTab();
      }
    } catch (e) { errs.push('midi mappings'); }
    try {
      if (p.customDivs && p.customDivs.length === 10) state.clock.customDivs = p.customDivs.slice();
      if (p.divBank != null) state.clock.bank = p.divBank;
      if (p.clipMode) state.clock.clipMode = p.clipMode;
      if (p.clipBars != null) {
        state.clock.clipBars = p.clipBars;
        const bb = document.getElementById('clipBarsBox');
        if (bb) bb.value = p.clipBars;
      }
      updateBankLabel();
    } catch (e) { errs.push('divs'); }
    try {
      if (p.perfMode) state.perfMode = p.perfMode;
      if (p.notePriority != null) state.notePriority = !!p.notePriority;
      if (p.latch != null) state.latch = !!p.latch;
      if (p.visibleSteps) state.visibleSteps = p.visibleSteps;
    } catch (e) { errs.push('ui'); }
    try {
      if (p.lists && typeof writeListLibrary === 'function') writeListLibrary(mergeNamed(loadListLibrary(), p.lists, tally));
      if (p.playlist && typeof applyPlaylistSnap === 'function') applyPlaylistSnap(p.playlist);
      if (state.playlist) {
        state.playlist.mode = 'dump';
        state.playlist.setChain = false;
        state.playlist.running = false;
        state.playlist.clipRunning = false;
      }
      if (typeof refreshPlListSelect === 'function') refreshPlListSelect();
      if (typeof renderPlaylist === 'function') renderPlaylist();
    } catch (e) { errs.push('playlist'); }
    state.clock.running = false; state.clock.recording = false; state.clock.recArm = false; state.clock.armed = false;
    // relayToOutput arms CC89 and the Relay button's visible "on" state
    // together (setExtRelayToOutput) - armed is being force-cleared
    // directly above, same as this whole block already does rather
    // than sending a live CC89 message mid-load, so relayToOutput and
    // the button need the same direct reset or they'd be left showing
    // "on" for something that's actually off.
    state.clock.relayToOutput = false;
    state.clock.divPending = false;
    document.getElementById('btnExtRelay')?.classList.remove('on');
    if (state.playlist) {
      state.playlist.running = false;
      state.playlist.clipRunning = false;
      state.playlist.patternTick = 0;
      state.playlist.clipTick = 0;
    }
    if (state.sequencer && typeof seqStopSilent === 'function') seqStopSilent();
    stopTimer();
    persistSession();
    buildGrid();
    try { refreshLibrarySelect(); } catch (e) { errs.push('library-list'); }
    try { if (typeof window._refreshRowSelect === 'function') window._refreshRowSelect(); } catch (e) { errs.push('rows-list'); }
    updateClockReadout();
    if (typeof updateChainChrome === 'function') updateChainChrome();
    setStatus(errs.length ? ('Project loaded with errors: ' + errs.join(', '))
      : 'Project loaded — merged with your saved items, nothing sent'
        + (tally.n ? ' (' + tally.n + ' of yours kept as "(before load)")' : ''));
  }
  function sendAppState() {
    // Main values first (spaced out), then the slot's Program Change,
    // then the pattern dump a beat later - never all in one instant.
    const n = sendPanelStaggered(release => {
      sendPC((state.pattern.slot | 0) - 1);
      setTimeout(() => {
        sendCurrentPattern();
        release();
        setStatus('State sent - Main + pattern. Filter levels, Rate and Clock Sync skipped');
      }, DUMP_GAP_MS);
    });
    if (n === false) return;
    flashBtn('btnSendState');
    setStatus('Sending state...');
  }
  document.getElementById('btnSendState')?.addEventListener('click', sendAppState);
  document.getElementById('btnSendPanel')?.addEventListener('click', () => {
    const n = sendPanelStaggered(release => {
      release();
      setStatus('Panel sent - Main values only. Filter levels, Rate and Clock Sync skipped');
    });
    if (n === false) return;
    flashBtn('btnSendPanel');
    setStatus('Sending ' + n + ' Main values...');
  });
  document.getElementById('btnSaveProject')?.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(collectProject(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'murf-project.json';
    a.click();
    setStatus('Project downloaded');
  });
  document.getElementById('btnOpenProject')?.addEventListener('click', () => document.getElementById('projectFile')?.click());
  document.getElementById('projectFile')?.addEventListener('change', ev => {
    const f = ev.target.files && ev.target.files[0];
    ev.target.value = '';
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const p = JSON.parse(r.result);
        applyProject(p);
      } catch (e) {
        setStatus('Bad project file (not JSON from Save project)');
      }
    };
    r.readAsText(f);
  });

  refreshClipSelect();
  updateClockReadout();
}
