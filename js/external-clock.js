// External Clock Sync: follow another device's MIDI clock, optional relay.

// ---------- External Clock Sync (Sync role, MIDI tab) ----------
// System Realtime bytes (Clock/Start/Continue/Stop) are a single byte
// with no channel nibble at all, unlike Note/CC - there's no such thing
// as "the clock on channel N" to filter by. Filtering instead happens
// by message type (checked below) and by which input port(s) have Sync
// checked, same as Track governs Note/CC passthrough for Map External.

import { TICKS_PER_QUARTER } from './constants.js';
import { state } from './state.js';
import { setStatus } from './midi-io.js';
import { armClockOn, clockPlay, clockStopDevice, clockTick, sendClockAt, setClockArmed, startTimer, tickMsForBpm } from './clock.js';
import { seqOnTick } from './sequencer.js';

export function setClockSource(src) {
  const c = state.clock;
  const was = c.source;
  c.source = src;
  const box = document.getElementById('bpmBox');
  if (box) box.disabled = (src === 'external');
  const badge = document.getElementById('extClockBadge');
  if (badge) badge.hidden = (src !== 'external');
  const relayBtn = document.getElementById('btnExtRelay');
  if (relayBtn) relayBtn.hidden = (src !== 'external');
  if (src === 'external') {
    c.extTickTimes = [];
    c.extStalled = false;
    startExtClockWatchdog();
    if (was !== 'external') setStatus('Clock source: External (following MIDI In)');
  } else {
    stopExtClockWatchdog();
    if (c.relayToOutput) setExtRelayToOutput(false);
    if (c.running) {
      // Resume the internal timer from wherever the tick count
      // currently sits - no MIDI side effects, this is just a local
      // mode switch, not a Continue.
      const tickMs = tickMsForBpm(c.bpm || 120);
      c.origin = performance.now() - (c.tick || 0) * tickMs;
      c.f8Sent = c.tick || 0;
      startTimer();
    }
    if (was === 'external') setStatus('Clock source: Internal');
  }
}
function startExtClockWatchdog() {
  stopExtClockWatchdog();
  state.clock.extWatchdog = setInterval(() => {
    const c = state.clock;
    if (!c.running || c.source !== 'external') return;
    if (!c.extStalled && performance.now() - (c.extLastTickAt || 0) > 600) {
      c.extStalled = true;
      setStatus('External clock stalled - no MIDI Clock received from the synced port');
    }
  }, 200);
}
function stopExtClockWatchdog() {
  if (state.clock.extWatchdog) { clearInterval(state.clock.extWatchdog); state.clock.extWatchdog = null; }
}
export function onExternalClockMessage(portId, e) {
  const roles = state.midiInputRoles[portId];
  if (!roles || !roles.sync) return;
  const data = e.data;
  if (!data || data.length !== 1) return; // Realtime bytes only - never Note/CC/PC/SysEx
  const status = data[0];
  const c = state.clock;
  if (status === 0xF8) {
    const now = performance.now();
    c.extLastTickAt = now;
    if (c.extStalled) { c.extStalled = false; setStatus('External clock resumed'); }
    // Rolling average for display only - the actual per-tick timing
    // below re-anchors origin from this tick's real arrival time, so
    // it stays correct even if this estimate is briefly off.
    c.extTickTimes.push(now);
    if (c.extTickTimes.length > TICKS_PER_QUARTER) c.extTickTimes.shift();
    if (c.extTickTimes.length >= 2) {
      const span = c.extTickTimes[c.extTickTimes.length - 1] - c.extTickTimes[0];
      const avgTickMs = span / (c.extTickTimes.length - 1);
      if (avgTickMs > 0) {
        c.bpm = Math.max(20, Math.min(300, Math.round(60000 / (avgTickMs * TICKS_PER_QUARTER))));
        const box = document.getElementById('bpmBox');
        if (box && document.activeElement !== box) box.value = c.bpm;
      }
    }
    if (!c.running) return;
    c.tick++;
    const tickMs = tickMsForBpm(c.bpm || 120);
    c.origin = now - c.tick * tickMs;
    clockTick();
    // Forward this same tick to the MuRF too, only when explicitly
    // told to - needed for a setup where the MuRF's own Animation
    // clock has to be genuinely MIDI-synced (Division/CC9 only work
    // as a clock divider while it is), as opposed to the default
    // external-clock-sync behavior where the MuRF is clocked some
    // other way (e.g. Tap/Step) and never touched from here.
    if (c.relayToOutput) sendClockAt(now);
  } else if (status === 0xFA) {
    clockPlay(true, { skipArm: !c.relayToOutput });
    // Same tick-0 compensation seqPlay() does for a fresh internal
    // Start, and deliberately only that: tick 0 never reaches
    // clockTick() on either clock path, and the Playlist/clips/playhead
    // are timed around that (their first tick is tick 1), so only the
    // Sequencer - which places content at tick 0 - gets it here too.
    seqOnTick();
  } else if (status === 0xFB) {
    clockPlay(false, { skipArm: !c.relayToOutput });
  } else if (status === 0xFC) {
    clockStopDevice();
  }
}
export function setExtRelayToOutput(on) {
  const c = state.clock;
  c.relayToOutput = !!on;
  const btn = document.getElementById('btnExtRelay');
  if (btn) btn.classList.toggle('on', c.relayToOutput);
  if (c.relayToOutput) {
    armClockOn();
    setStatus('Relaying external clock to the MuRF - Clock Sync armed');
  } else {
    // Symmetric with arming it on: don't leave the MuRF's own Clock
    // Sync believing a clock is still coming if this is what was
    // feeding it - otherwise its pattern just silently stalls waiting
    // on ticks that stop arriving.
    setClockArmed(false);
    setStatus('Stopped relaying clock to the MuRF');
  }
}
