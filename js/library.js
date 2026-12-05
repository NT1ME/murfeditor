// Pattern/panel library, Send panel / Send state, factory presets.

// Pattern library in this browser (localStorage).
// Name comes from the .syx filename. iCloud folder is the master archive.

import { LIBRARY_KEY, ROWS_KEY, storageRead, storageWrite } from './storage.js';
import { PANEL_SEND_GAP_MS } from './constants.js';
import { createJobGroup } from './timers.js';
import { persistSession, pushUndo, state } from './state.js';
import { setStatus } from './midi-io.js';
import { sendCC } from './output.js';
import { buildPatternSysex } from './pattern-sysex.js';
import { buildGrid } from './pattern-grid.js';
import { flashBtn } from './performance.js';
import { openConfirm, openNameModal } from './tabs-and-focus.js';
import { refreshPlaylistMenus } from './playlist.js';

export function loadLibrary() {
  return storageRead(LIBRARY_KEY, {});
}

export function writeLibrary(lib) {
  return storageWrite(LIBRARY_KEY, lib);
}

// Named single-band rows (Save/Load Row on the pattern toolbar).
export function loadRows() {
  return storageRead(ROWS_KEY, {});
}

export function writeRows(rows) {
  return storageWrite(ROWS_KEY, rows);
}



export function toggleMidiValue(cc, uiOn) {
  if (cc === 87 || cc === 68) return uiOn ? 0 : 127;
  return uiOn ? 127 : 0;
}
export function toggleUiOn(cc, midiVal) {
  if (cc === 87 || cc === 68) return (midiVal | 0) < 64;
  return (midiVal | 0) >= 64;
}
// Open Project merges into what's already saved instead of replacing it.
// Same name in both: the project's version wins (it's what you asked to
// see), and if yours differed it's kept as "<name> (before load)" so
// nothing is lost. tally.n counts how many of those backups were made.
export function mergeNamed(current, incoming, tally) {
  const out = Object.assign({}, current || {});
  Object.keys(incoming || {}).forEach(name => {
    if (name in out && JSON.stringify(out[name]) !== JSON.stringify(incoming[name])) {
      out[name + ' (before load)'] = out[name];
      if (tally) tally.n++;
    }
    out[name] = incoming[name];
  });
  return out;
}
export function snapshotPanel() {
  const panel = Object.assign({}, state.ccs || {});
  document.querySelectorAll('[data-cc]').forEach(el => {
    const cc = String(el.dataset.cc);
    if (el.tagName === 'INPUT') panel[cc] = parseInt(el.value, 10) || 0;
    else panel[cc] = toggleMidiValue(parseInt(cc,10), el.classList.contains('on'));
  });
  panel.channel = state.channel;
  state.ccs = Object.assign({}, panel);
  return panel;
}
export function applyPanel(panel) {
  if (!panel) return;
  if (panel.channel) {
    state.channel = panel.channel;
    const sel = document.getElementById('midiChannel');
    if (sel) sel.value = String(panel.channel);
  }
  document.querySelectorAll('[data-cc]').forEach(el => {
    const cc = String(el.dataset.cc);
    if (panel[cc] == null) return;
    const v = panel[cc] | 0;
    if (el.tagName === 'INPUT') {
      el.value = v;
      el.dataset.sent = String(v);
      const wrap = el.closest('.control') || el.parentElement;
      if (wrap) wrap.querySelectorAll('input').forEach(inp => { inp.value = v; if (inp.classList.contains('cc-slider')) inp.dataset.sent = String(v); });
    } else {
      el.classList.toggle('on', toggleUiOn(parseInt(cc,10), v));
    }
    /* restore UI only; sending is sendPanelStaggered's job */
  });
}

// The Main-page values worth sending as a set, in send order (Envelope
// before Env Scale so the explicit scale is the one that sticks). Not
// sent, on purpose: the filter levels CC20-27 (each also halts the
// pattern), Rate CC9 (it's the clock division while synced), and Clock
// Sync CC89 (owned by the clock controls - its toggle can show "on"
// while the app isn't arming or relaying anything, and sending it from
// here would arm the MuRF's clock sync behind the app's back).
const PANEL_SEND_CCS = [1, 2, 3, 7, 8, 70, 68, 85, 86, 87];
// The tail of Send panel / Send state (the PC and pattern dump come last).
export const panelJobs = createJobGroup('Send state', () => { state.busy.panel = false; });
// Returns false if it refused to send, else how many values it queued.
// afterFn(release) runs once the last value has gone out and must call
// release() when whatever it chains on is done too; with no afterFn it
// releases itself.
export function sendPanelStaggered(afterFn) {
  if (!state.output) { setStatus('Pick a MIDI port first'); return false; }
  if (state.busy.panel) { setStatus('Panel send already in progress'); return false; }
  if (state.clock.halted) { setStatus('MuRF is halted - start the clock first'); return false; }
  if (state.busy.setChain || state.busy.dumps) { setStatus('Dumps or Set Chain still going - wait'); return false; }
  const panel = snapshotPanel();
  const list = PANEL_SEND_CCS.filter(cc => panel[cc] != null);
  // Timestamped, so the spacing doesn't depend on browser timer jitter,
  // and held back if a SysEx dump is still physically going out.
  const t0 = Math.max(performance.now(), state.clock.sysexBusyUntil || 0) + PANEL_SEND_GAP_MS;
  list.forEach((cc, i) => sendCC(cc, panel[cc] | 0, t0 + i * PANEL_SEND_GAP_MS));
  state.busy.panel = true;
  const release = () => { state.busy.panel = false; };
  const wait = Math.max(0, t0 + list.length * PANEL_SEND_GAP_MS - performance.now());
  panelJobs.later(() => { if (afterFn) afterFn(release); else release(); }, wait);
  return list.length;
}
export function saveLibraryDump(name, bytes, slot) {
  const lib = loadLibrary();
  let hex = '';
  for (let i = 0; i < bytes.length; i++) hex += bytes[i].toString(16).padStart(2, '0');
  lib[name] = { hex, slot: slot || state.pattern.slot, panel: snapshotPanel() };
  writeLibrary(lib);
}

export function hexToBytes(hex) {
  const clean = String(hex).replace(/[^0-9a-fA-F]/g, '');
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.substr(i * 2, 2), 16);
  return out;
}

function applyPayloadToGrid(payloadStr, slot) {
  if (payloadStr.length < 262) return;
  if (slot) {
    state.pattern.slot = slot;
    document.getElementById('patternSlot').value = slot;
  }
  const lfo = parseInt(payloadStr.slice(6 + 7 * 32 + 30, 6 + 7 * 32 + 32), 16) || 0;
  state.pattern.lfo = lfo;
  document.getElementById('patternLfo').value = lfo;
  for (let i = 0; i < 8; i++) {
    const field = payloadStr.slice(6 + i * 32, 6 + (i + 1) * 32);
    const stepHex = field.slice(0, 16);
    const len = parseInt(field.slice(28, 30), 16) || 16;
    const bytesArr = [];
    for (let j = 0; j < 16; j += 2) bytesArr.push(parseInt(stepHex.slice(j, j + 2), 16) || 0);
    const steps = new Set();
    for (let bi = 0; bi < 8; bi++) {
      for (let bit = 0; bit < 8; bit++) {
        if (bytesArr[bi] & (1 << bit)) steps.add(bi * 8 + bit + 1);
      }
    }
    state.pattern.bands[7 - i] = { length: Math.max(1, Math.min(64, len)), steps };
  }
  buildGrid();
}

export function refreshLibrarySelect() {
  const sel = document.getElementById('patternLibrary');
  if (!sel) return;
  const current = sel.value;
  const q = (document.getElementById('librarySearch')?.value || '').toLowerCase();
  const lib = loadLibrary();
  const names = Object.keys(lib).filter(name => {
    if (!q) return true;
    const slot = String(lib[name].slot || '');
    return name.toLowerCase().includes(q) || slot.includes(q);
  }).sort((a, b) => {
    const sa = Number(lib[a].slot) || 99;
    const sb = Number(lib[b].slot) || 99;
    if (sa !== sb) return sa - sb;
    return a.localeCompare(b);
  });
  sel.innerHTML = '<option value="">— imported patterns —</option>';
  names.forEach(name => {
    const opt = document.createElement('option');
    opt.value = name;
    const slot = lib[name].slot;
    opt.textContent = (slot ? ('Slot ' + slot + ' — ') : '') + name;
    sel.appendChild(opt);
  });
  if (current && lib[current]) sel.value = current;
}

function loadLibraryItem(name) {
  const lib = loadLibrary();
  const item = lib[name];
  if (!item) {
    setStatus('Not in library: ' + name);
    return;
  }
  pushUndo();
  const sendAs = parseInt(document.getElementById('sendAsSlot').value, 10) || item.slot || state.pattern.slot;
  let bytes = hexToBytes(item.hex);
  bytes = new Uint8Array(bytes);
  if (bytes.length >= 10 && bytes[0] === 0xF0) {
    const nn = sendAs.toString(16).toUpperCase().padStart(2, '0');
    bytes[8] = nn.charCodeAt(0);
    bytes[9] = nn.charCodeAt(1);
  }
  if (bytes.length >= 6) {
    let payload = '';
    for (let i = 4; i < bytes.length - 1; i++) payload += String.fromCharCode(bytes[i]);
    applyPayloadToGrid(payload, sendAs);
  }
  applyPanel(item.panel);
  persistSession();
  setStatus('Loaded to grid: ' + name + ' (slot ' + sendAs + ', not sent)');
}

export function initFactoryPresets() {
  const sendAs = document.getElementById('sendAsSlot');
  if (sendAs && !sendAs.options.length) {
    for (let i = 1; i <= 24; i++) {
      if (i === 1 || i === 13) continue;
      const opt = document.createElement('option');
      opt.value = i;
      opt.textContent = i + (i <= 12 ? ' Bass' : ' Mids');
      if (i === 12) opt.selected = true;
      sendAs.appendChild(opt);
    }
  }
  refreshLibrarySelect();
  const search = document.getElementById('librarySearch');
  if (search) search.addEventListener('input', refreshLibrarySelect);
  document.getElementById('btnLoadLibrary').addEventListener('click', () => {
    flashBtn('btnLoadLibrary');
    const name = document.getElementById('patternLibrary').value;
    if (!name) { setStatus('Pick a library pattern first'); return; }
    loadLibraryItem(name);
  });
  document.getElementById('btnSaveLibrary').addEventListener('click', () => {
    flashBtn('btnSaveLibrary');
    openNameModal('slot-' + state.pattern.slot, (name) => {
      try {
        const syx = buildPatternSysex();
        saveLibraryDump(name, syx, state.pattern.slot);
        refreshLibrarySelect();
        document.getElementById('patternLibrary').value = name;
        refreshPlaylistMenus();
        setStatus('Saved to library: ' + name);
      } catch (err) {
        setStatus('Save failed: ' + err.message);
      }
    });
  });
  document.getElementById('btnDeleteLibrary').addEventListener('click', () => {
    flashBtn('btnDeleteLibrary');
    const name = document.getElementById('patternLibrary').value;
    if (!name) { setStatus('Pick a library pattern first'); return; }
    openConfirm('Delete library pattern “' + name + '”?', () => {
      const lib = loadLibrary();
      delete lib[name];
      writeLibrary(lib);
      refreshLibrarySelect();
      setStatus('Removed from library: ' + name);
    });
  });
  document.getElementById('btnDeleteAllLibrary').addEventListener('click', () => {
    flashBtn('btnDeleteAllLibrary');
    openConfirm('Clear the in-app library? iCloud files will not be deleted.', () => {
      writeLibrary({});
      refreshLibrarySelect();
      setStatus('Library cleared (iCloud files unchanged)');
    });
  });
  document.getElementById('btnExportLibrary').addEventListener('click', () => {
    const name = document.getElementById('patternLibrary').value;
    if (!name) { setStatus('Pick a library pattern first'); return; }
    const item = loadLibrary()[name];
    if (!item) return;
    const bytes = hexToBytes(item.hex);
    const blob = new Blob([bytes], { type: 'application/octet-stream' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name + '.syx';
    a.click();
    URL.revokeObjectURL(a.href);
    setStatus('Exported ' + name + '.syx');
  });
}
