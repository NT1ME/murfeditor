// Small utilities and the Web MIDI port layer (init, ports, midiSend).

// ---------- Utilities ----------

import { state } from './state.js';
import { logMidiOut } from './midi-log.js';
import { attachExternalInputListeners, isMidiTabActive, loadMidiRoles, loadRemoteMappings } from './map-external.js';
import { renderMidiTab } from './midi-tab.js';

export function setStatus(msg) {
  document.getElementById('status').textContent = msg;
}

export function midiChannelByte() {
  return (state.channel - 1) & 0x0F;
}

// ---------- Web MIDI ----------
export async function initMIDI() {
  if (!navigator.requestMIDIAccess) {
    setStatus('Web MIDI not available in this browser');
    return;
  }
  try {
    state.midiAccess = await navigator.requestMIDIAccess({ sysex: true });
    state.midiAccess.onstatechange = refreshPorts;
    loadMidiRoles();
    loadRemoteMappings();
    refreshPorts();
    setStatus('MIDI ready — select a port');
  } catch (err) {
    setStatus('MIDI access denied or failed: ' + err.message);
    if (isMidiTabActive()) renderMidiTab();
  }
}

function fillPortSelect(sel, current, emptyLabel) {
  if (!sel) return;
  sel.innerHTML = '<option value="">' + emptyLabel + '</option>';
  if (!state.midiAccess) return;
  for (const out of state.midiAccess.outputs.values()) {
    const opt = document.createElement('option');
    opt.value = out.id;
    opt.textContent = out.name;
    sel.appendChild(opt);
  }
  if (current) sel.value = current;
}
export function refreshPorts() {
  const sel = document.getElementById('midiPort');
  fillPortSelect(sel, sel && sel.value, 'Select port…');
  updateMidiLed();
  attachExternalInputListeners();
  if (isMidiTabActive()) renderMidiTab();
}

export function selectPort(id) {
  if (!state.midiAccess) return;
  state.output = id ? state.midiAccess.outputs.get(id) : null;
  updateMidiLed();
  document.getElementById('midiLabel').textContent =
    state.output ? 'MIDI: ' + state.output.name : 'MIDI: disconnected';
  setStatus(state.output ? ('Connected: ' + state.output.name) : 'No port selected');
}

function updateMidiLed() {
  document.getElementById('midiLed').classList.toggle('on', !!state.output);
}

function flashMidi() {
  const led = document.getElementById('midiLed');
  if (!led) return;
  led.classList.add('flash');
  setTimeout(() => led.classList.remove('flash'), 120);
}

// The one place anything is sent to the selected output. Handles a stalled
// port, the activity LED and the Log tab. `quiet` skips the LED and log for
// high-rate traffic (clock ticks, panic) that would only be noise.
export function midiSend(bytes, timestamp, quiet) {
  if (!state.output) return false;
  let ok = false;
  try {
    if (timestamp != null) state.output.send(bytes, timestamp);
    else state.output.send(bytes);
    ok = true;
  } catch (e) {
    setStatus('MIDI port stalled — pick the port again');
  }
  if (ok && !quiet) { flashMidi(); logMidiOut(bytes); }
  return ok;
}
