// Map External: learn and apply mappings from external controllers.
// (Classic script: shares one global scope with the other js/*.js files; load order is in index.html.)

// ---------- External MIDI controller mapping (Map External / MIDI tab) ----------
// Independent from the digit-key Map mode above: this listens to whatever
// input ports have "Remote" checked in the MIDI tab and routes their CC/
// note messages straight to app controls (sliders, toggle buttons, plain
// action buttons), regardless of which app tab is on screen - the target
// elements always exist in the DOM, tabs only hide them with CSS. Learned
// mappings and port roles persist across reloads.
const MIDI_ROLES_KEY = 'murf-midi-roles-v1';
const REMOTE_MAP_KEY = 'murf-remote-map-v1';
const MIDI_MAP_LIBRARY_KEY = 'murf-midi-map-library-v1';
const attachedInputIds = new Set();
const remoteEdgeState = {}; // key -> last received value, for rising-edge detection on plain action buttons
// While applyRemoteMapping fires a real el.click() to reuse a button's
// own handler, that click bubbles right back up to the Map External
// arm-listener below. Without this flag, a mapped control receiving a
// message *while still in Map External mode* would re-arm itself as the
// next learn target instead of actually firing - this suppresses the
// arm-listener only for that one synthetic click.
let suppressMapExternalIntercept = false;

function saveMidiRoles() {
  try {
    localStorage.setItem(MIDI_ROLES_KEY, JSON.stringify({
      input: state.midiInputRoles,
      output: state.midiOutputRoles
    }));
  } catch (_) {}
}
function loadMidiRoles() {
  try {
    const raw = localStorage.getItem(MIDI_ROLES_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    state.midiInputRoles = parsed.input || {};
    state.midiOutputRoles = parsed.output || {};
  } catch (_) {}
}
function saveRemoteMappings() {
  try { localStorage.setItem(REMOTE_MAP_KEY, JSON.stringify(state.remoteMappings)); } catch (_) {}
}
function loadRemoteMappings() {
  try {
    const raw = localStorage.getItem(REMOTE_MAP_KEY);
    if (raw) state.remoteMappings = JSON.parse(raw) || {};
  } catch (_) { state.remoteMappings = {}; }
}
// Named, standalone mapping presets - separate from the single "current"
// mapping table above, so a controller's whole knob/button layout can be
// saved, exported, and reloaded independent of any particular project.
function loadMidiMapLibrary() {
  try { return JSON.parse(localStorage.getItem(MIDI_MAP_LIBRARY_KEY) || '{}'); } catch (_) { return {}; }
}
function writeMidiMapLibrary(lib) {
  try { localStorage.setItem(MIDI_MAP_LIBRARY_KEY, JSON.stringify(lib)); } catch (_) {}
}
function refreshMidiMapLibrarySelect() {
  const sel = document.getElementById('midiMapLibrary');
  if (!sel) return;
  const lib = loadMidiMapLibrary();
  const cur = sel.value;
  sel.innerHTML = '<option value="">— saved mappings —</option>';
  Object.keys(lib).sort().forEach(name => {
    const opt = document.createElement('option');
    opt.value = name;
    opt.textContent = name;
    sel.appendChild(opt);
  });
  if (cur && lib[cur]) sel.value = cur;
}
function ensurePortRoles(map, id) {
  if (!map[id]) map[id] = { track: false, sync: false, remote: false };
  return map[id];
}
function isMidiTabActive() {
  const v = document.getElementById('view-midi');
  return !!(v && v.classList.contains('active'));
}
// A Twister-style controller exposes matching input and output ports
// under the same name (one strand, bidirectional) - that's the only
// signal Web MIDI gives us to pair "learned from this input" with
// "send LED feedback to this output" without asking the user to wire
// it up by hand.
function findMatchingOutputId(portName) {
  if (!state.midiAccess) return null;
  for (const out of state.midiAccess.outputs.values()) {
    if (out.name === portName) return out.id;
  }
  return null;
}

function attachExternalInputListeners() {
  if (!state.midiAccess) return;
  for (const input of state.midiAccess.inputs.values()) {
    if (attachedInputIds.has(input.id)) continue;
    attachedInputIds.add(input.id);
    input.onmidimessage = (e) => {
      onExternalMidiMessage(input.id, input.name, e);
      onExternalClockMessage(input.id, e);
    };
  }
  // Restored from a previous session (or a loaded project) with Sync
  // already checked on some port - pick that back up now that ports
  // are actually enumerated, rather than waiting on a checkbox click.
  const anySync = Object.values(state.midiInputRoles).some(r => r && r.sync);
  setClockSource(anySync ? 'external' : 'internal');
}

const MAP_EXTERNAL_EXCLUDED_IDS = new Set(['btnMapMode', 'btnMapExternal', 'btnHelpHints', 'raAbsBtn', 'raRelBtn', 'raCloseBtn']);
function isMappableTarget(el) {
  if (!el || !el.id) return false;
  if (el.tagName === 'INPUT' && el.type === 'range' && el.classList.contains('cc-slider')) return true;
  if (el.tagName === 'BUTTON' && !MAP_EXTERNAL_EXCLUDED_IDS.has(el.id)) return true;
  if (el.id === 'divSelect') return true;
  return false;
}
function targetKind(el) {
  if (el.id === 'divSelect') return 'division';
  if (el.classList.contains('cc-slider')) return 'slider';
  if (el.classList.contains('toggle')) return 'toggle';
  return 'oneshot';
}
function armMapExternalTarget(el) {
  document.querySelectorAll('.map-ext-pick').forEach(b => b.classList.remove('map-ext-pick'));
  el.classList.add('map-ext-pick');
  state.mapExternalTarget = { id: el.id, kind: targetKind(el) };
  setStatus('Map External: move a knob/fader or press a button on your controller for ' + el.id.replace(/^btn|^tog|^slider-cc-/, ''));
}

function initMapExternal() {
  const btn = document.getElementById('btnMapExternal');
  btn?.addEventListener('click', () => {
    state.mapExternalMode = !state.mapExternalMode;
    state.mapExternalTarget = null;
    btn.classList.toggle('on-map-ext', !!state.mapExternalMode);
    document.querySelectorAll('.map-ext-pick').forEach(b => b.classList.remove('map-ext-pick'));
    setStatus(state.mapExternalMode ? 'Map External: click a slider or button to learn' : 'Map External off');
  });
  const intercept = (e) => {
    if (!state.mapExternalMode || suppressMapExternalIntercept) return;
    const el = e.target && e.target.closest && e.target.closest('.cc-slider, button, #divSelect');
    if (!isMappableTarget(el)) return;
    e.preventDefault();
    e.stopPropagation();
    if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
    armMapExternalTarget(el);
  };
  document.addEventListener('pointerdown', intercept, true);
  document.addEventListener('click', intercept, true);

  document.getElementById('btnMidiMapClearAll')?.addEventListener('click', () => {
    openConfirm('Clear all external MIDI mappings?', () => {
      state.remoteMappings = {};
      saveRemoteMappings();
      renderMappingsTable();
      setStatus('All external mappings cleared');
    });
  });
  document.getElementById('raAbsBtn')?.addEventListener('click', () => setToastMode('absolute'));
  document.getElementById('raRelBtn')?.addEventListener('click', () => setToastMode('relative'));
  document.getElementById('raStepInput')?.addEventListener('change', (e) => {
    const key = document.getElementById('mapRelAbsToast').dataset.key;
    const m = state.remoteMappings[key];
    if (!m) return;
    m.step = Math.max(1, Math.min(20, parseInt(e.target.value, 10) || 1));
    e.target.value = m.step;
    saveRemoteMappings();
  });
  document.getElementById('raCloseBtn')?.addEventListener('click', () => {
    document.getElementById('mapRelAbsToast').hidden = true;
  });

  refreshMidiMapLibrarySelect();
  document.getElementById('btnMidiMapLoad')?.addEventListener('click', () => {
    const name = document.getElementById('midiMapLibrary').value;
    if (!name) { setStatus('Pick a saved mapping set first'); return; }
    const item = loadMidiMapLibrary()[name];
    if (!item) return;
    state.remoteMappings = JSON.parse(JSON.stringify(item.mappings || {}));
    saveRemoteMappings();
    renderMappingsTable();
    setStatus('Loaded mapping set: ' + name);
  });
  document.getElementById('btnMidiMapSave')?.addEventListener('click', () => {
    openNameModal('mapping-' + new Date().toISOString().slice(0, 10), (name) => {
      if (!name) return;
      const lib = loadMidiMapLibrary();
      lib[name] = { mappings: state.remoteMappings };
      writeMidiMapLibrary(lib);
      refreshMidiMapLibrarySelect();
      document.getElementById('midiMapLibrary').value = name;
      setStatus('Saved mapping set: ' + name);
    });
  });
  document.getElementById('btnMidiMapDelete')?.addEventListener('click', () => {
    const name = document.getElementById('midiMapLibrary').value;
    if (!name) { setStatus('Pick a saved mapping set first'); return; }
    openConfirm('Delete saved mapping set “' + name + '”?', () => {
      const lib = loadMidiMapLibrary();
      delete lib[name];
      writeMidiMapLibrary(lib);
      refreshMidiMapLibrarySelect();
      setStatus('Deleted mapping set: ' + name);
    });
  });
  document.getElementById('btnMidiMapExport')?.addEventListener('click', () => {
    const name = document.getElementById('midiMapLibrary').value;
    const data = name ? loadMidiMapLibrary()[name] : { mappings: state.remoteMappings };
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = (name || 'murf-midi-mapping') + '.json';
    a.click();
    URL.revokeObjectURL(a.href);
    setStatus('Exported mapping set' + (name ? ': ' + name : ' (current)'));
  });
  document.getElementById('midiMapImportFile')?.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        const mappings = (data && data.mappings) || data;
        state.remoteMappings = mappings || {};
        saveRemoteMappings();
        renderMappingsTable();
        setStatus('Imported mapping set from ' + file.name);
      } catch (err) {
        setStatus('Bad mapping file (not JSON from Export)');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  });
}

function setToastMode(mode) {
  const toast = document.getElementById('mapRelAbsToast');
  const m = state.remoteMappings[toast.dataset.key];
  if (!m) return;
  m.mode = mode;
  saveRemoteMappings();
  updateRelAbsToastUI(m);
  renderMappingsTable();
}
function updateRelAbsToastUI(m) {
  document.getElementById('raAbsBtn').classList.toggle('on', m.mode === 'absolute');
  document.getElementById('raRelBtn').classList.toggle('on', m.mode === 'relative');
  document.getElementById('raStepWrap').hidden = m.mode !== 'relative';
  document.getElementById('raStepInput').value = m.step || 1;
}
function showRelAbsToast(m) {
  const toast = document.getElementById('mapRelAbsToast');
  document.getElementById('mapRelAbsLabel').textContent = 'Mode for ' + m.control + ':';
  toast.dataset.key = m.key;
  toast.hidden = false;
  updateRelAbsToastUI(m);
}

function currentControlValue(controlId, kind) {
  const el = document.getElementById(controlId);
  if (!el) return null;
  if (kind === 'slider') return parseInt(el.value, 10) || 0;
  if (kind === 'toggle') return el.classList.contains('on') ? 127 : 0;
  return null;
}

function sendMappingFeedback(controlId, value) {
  if (!state.midiAccess) return;
  for (const key in state.remoteMappings) {
    const m = state.remoteMappings[key];
    if (m.control !== controlId) continue;
    // Resolved by name every time rather than trusting a stored output
    // id - ids aren't stable across reconnects/reloads/machines, but a
    // Twister-style controller's input and output ports keep the same
    // name, so that's the only durable link between "learned from this
    // input" and "send feedback to this output".
    const outputId = findMatchingOutputId(m.portName);
    if (!outputId) continue;
    const roles = state.midiOutputRoles[outputId];
    if (!roles || !roles.remote) continue;
    const out = state.midiAccess.outputs.get(outputId);
    if (!out) continue;
    const statusByte = (m.type === 'cc' ? 0xB0 : 0x90) | ((m.channel - 1) & 0x0F);
    try { out.send([statusByte, m.number, Math.max(0, Math.min(127, value | 0))]); } catch (_) {}
  }
}

function applyRemoteMapping(m, value) {
  const el = document.getElementById(m.control);
  if (!el) return;
  if (m.kind === 'slider') {
    const cur = parseInt(el.value, 10) || 0;
    let next;
    if (m.mode === 'relative') {
      const delta = (value - 64) * (m.step || 1);
      next = cur + delta;
    } else {
      next = value;
    }
    next = Math.max(0, Math.min(127, next));
    if (next === cur) return;
    el.value = next;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  } else if (m.kind === 'toggle') {
    const wantOn = value >= 64;
    if (el.classList.contains('on') !== wantOn) {
      suppressMapExternalIntercept = true;
      el.click();
      suppressMapExternalIntercept = false;
    }
  } else if (m.kind === 'division') {
    // The value is a CC9-style number: whichever division's range it
    // falls in (the same ranges the MuRF itself uses) becomes the
    // current Division. The screen follows at once; the CC9 to the box
    // (and the take, if recording) goes out when requestDivision decides
    // it's safe.
    requestDivision(divisionIndexForCC(value));
  } else {
    // Plain action button: fire once per rising edge (press), ignore
    // releases entirely - matches a Twister button in Hold/momentary
    // mode; a Toggle-mode Twister button will only fire this on the
    // press that turns it on, not the one that turns it off.
    const last = remoteEdgeState[m.key] || 0;
    if (value >= 64 && last < 64) {
      suppressMapExternalIntercept = true;
      el.click();
      suppressMapExternalIntercept = false;
    }
  }
  remoteEdgeState[m.key] = value;
}

function logMidiIn(text) {
  if (!text) return;
  const entries = midiLog.entries;
  entries.push({ time: midiLogTime(), text: '← ' + text });
  if (entries.length > midiLog.max) entries.shift();
  if (isMidiLogTabActive()) { renderMidiLogEntry(entries[entries.length - 1]); updateMidiLogCount(); }
}

function onExternalMidiMessage(portId, portName, e) {
  const data = e.data;
  if (!data || data.length < 2) return;
  const status = data[0];
  const hi = status & 0xF0;
  if (hi !== 0xB0 && hi !== 0x90 && hi !== 0x80) return;
  const channel = (status & 0x0F) + 1;
  const msgClass = hi === 0xB0 ? 'cc' : 'note';
  const number = data[1];
  const value = hi === 0x80 ? 0 : (data[2] | 0);
  // Keyed by port *name*, not the browser-assigned port id - ids churn
  // across reloads, replugs, and definitely across machines, but a
  // mapping needs to survive all of that once it's exportable/savable.
  const key = portName + '|' + channel + '|' + msgClass + '|' + number;

  if (state.mapExternalMode && state.mapExternalTarget) {
    // Learning: ignore note-off/CC-release-only noise as the trigger,
    // a real press or turn is what we want to bind to.
    if (msgClass === 'note' && hi !== 0x90) return;
    const target = state.mapExternalTarget;
    // Division picks its value from a CC number's value, so a note
    // (whose "value" is just velocity) can't drive it - keep waiting.
    if (target.kind === 'division' && msgClass === 'note') return;
    const el = document.getElementById(target.id);
    const mapping = {
      key, control: target.id, kind: target.kind, mode: 'absolute', step: 1,
      portName, channel, type: msgClass, number
    };
    state.remoteMappings[key] = mapping;
    saveRemoteMappings();
    const inputRoles = ensurePortRoles(state.midiInputRoles, portId);
    if (!inputRoles.track) { inputRoles.track = true; saveMidiRoles(); }
    const feedbackOutputId = findMatchingOutputId(portName);
    if (feedbackOutputId) {
      const outputRoles = ensurePortRoles(state.midiOutputRoles, feedbackOutputId);
      if (!outputRoles.remote) { outputRoles.remote = true; saveMidiRoles(); }
    }
    el && el.classList.remove('map-ext-pick');
    state.mapExternalTarget = null;
    if (isMidiTabActive()) renderMidiTab();
    setStatus('Learned: ' + target.id + ' ← ' + portName + ' ' + (msgClass === 'cc' ? 'CC' + number : 'Note ' + number) + ' ch' + channel);
    if (mapping.kind === 'slider') showRelAbsToast(mapping);
    const cur = currentControlValue(mapping.control, mapping.kind);
    if (cur != null) sendMappingFeedback(mapping.control, cur);
    return;
  }

  const roles = state.midiInputRoles[portId];
  if (!roles || !roles.track) return;

  // Mute/Trigger/Sustain performance notes always pass straight through
  // to the Keyboard/Stack engine using the app's fixed note ranges -
  // no per-note learn step, and these 24 notes are never available for
  // Map External's generic CC/note learning below.
  if (msgClass === 'note' && modeOfNote(number) != null) {
    const heldKey = 'ext:' + portId + ':' + number;
    if (hi === 0x90 && value > 0) performExternalNoteOn(number, heldKey);
    else performExternalNoteOff(heldKey);
    return;
  }

  const m = state.remoteMappings[key];
  if (!m) return;
  logMidiIn(m.control + ' ' + (msgClass === 'cc' ? 'CC' + number : 'Note' + number) + ' = ' + value);
  applyRemoteMapping(m, value);
}
