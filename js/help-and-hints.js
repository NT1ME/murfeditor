// Digit maps, keyboard hints, Map/Help panels.

// ---------- Boot ----------

import { DIGITS_KEY, storageRead, storageWrite } from './storage.js';
import { state } from './state.js';
import { setStatus } from './midi-io.js';
import { MAP_EXTERNAL_EXCLUDED_IDS } from './map-external.js';
import { activeTab } from './performance.js';


function loadDigitMapAll() {
  return storageRead(DIGITS_KEY, {});
}
export function loadDigitMap() {
  const all = loadDigitMapAll();
  const tab = activeTab() || 'pattern';
  if (all[tab] && typeof all[tab] === 'object' && !Array.isArray(all[tab])) return all[tab];
  // migrate old flat map onto pattern
  if (all['1'] || all['2']) return all;
  return all[tab] || {};
}
export function writeDigitMap(obj) {
  const all = loadDigitMapAll();
  const tab = activeTab() || 'pattern';
  all[tab] = obj;
  storageWrite(DIGITS_KEY, all);
}
export function applyKbdHints() {
  const factory = {
    btnSendPattern: 'P', btnAutoSend: 'A', btnSeqWrite: 'N',
    btnUndo: '⌘Z', btnRedo: '⌘⇧Z',
    btnClearAll: '⌘X', btnInvert: 'I', btnFlip: 'F', btnInvertSel: '⌘⇧I', btnFlipSel: '⌘⇧F',
    btnCopyPattern: '⌘⇧C', btnPastePattern: '⌘⇧V',
    btnCopyBand: '⌘C', btnPasteBand: '⌘V', btnInitPattern: '⌘I',
    btnSaveLibrary: '⌘S', btnLoadLibrary: '⌘O',
    btnSelectAllBands: '⌘A',
    btnPlay: '⇧↵', btnContinue: '⌘↵', btnClockStop: '⇧Space', btnPauseAll: '⌥Space', btnResetAll: '⌥Z', btnPlayClip: '⌘⇧↵', btnRecord: '\\', btnGlobalPatternReset: 'Z', btnHaltPattern: '⇧X', btnStopPattern: 'X', btnGlobalClockReset: 'C', btnFollow: '⇧F', btnNoteReset: 'C', btnStackReset: 'C', btnNotePriority: 'N', btnStackPriority: 'N', btnLatch: 'V', btnStackLatch: 'V', btnKeyStep: 'X', btnStackStep: 'X', btnTapTempo: 'T', btnSaveClip: '⌘S', btnLoadClip: '⌘O', btnDeleteClip: '⌘X', btnSaveProject: '⌘⇧S', btnOpenProject: '⌘⇧O', 
    btnZoomOut: '−', btnZoomIn: '+',
    togBypass: 'B', togLfo: 'L', togFreq: 'M', togStaccato: '⇧S', togClockSync: '⇧C',
    btnClockArm: '⇧C',
    btnPlSaveList: '⌘S', btnPlLoadList: '⌘O', btnPlDeleteList: '⌘X'
  };
  const map = loadDigitMap();
  const inv = {};
  Object.keys(map).forEach(d => { inv[map[d]] = (inv[map[d]] ? inv[map[d]] + ' ' : '') + d; });
  document.querySelectorAll('[data-kbd]').forEach(el => el.removeAttribute('data-kbd'));
  Object.keys(factory).forEach(id => {
    const el = document.getElementById(id);
    if (el) el.setAttribute('data-kbd', factory[id] + (inv[id] ? ' · ' + inv[id] : ''));
  });
  Object.keys(inv).forEach(id => {
    if (factory[id]) return;
    const el = document.getElementById(id);
    if (el) el.setAttribute('data-kbd', inv[id]);
  });
}
export function initMapAndHelp() {
  applyKbdHints();
  const mapBtn = document.getElementById('btnMapMode');
  const helpBtn = document.getElementById('btnHelpHints');
  mapBtn?.addEventListener('click', () => {
    state.mapMode = !state.mapMode;
    state.mapTarget = null;
    mapBtn.classList.toggle('on', !!state.mapMode);
    mapBtn.classList.toggle('on-map', !!state.mapMode);
    document.querySelectorAll('button.map-pick').forEach(b => b.classList.remove('map-pick'));
    setStatus(state.mapMode ? 'Map: tap a button, then a digit 1–0' : 'Map off');
  });
  document.addEventListener('click', (e) => {
    if (!state.mapMode) return;
    const btn = e.target && e.target.closest && e.target.closest('button');
    if (!btn || MAP_EXTERNAL_EXCLUDED_IDS.has(btn.id)) return;
    if (!btn.id) return;
    e.preventDefault();
    e.stopPropagation();
    document.querySelectorAll('button.map-pick').forEach(b => b.classList.remove('map-pick'));
    btn.classList.add('map-pick');
    state.mapTarget = btn.id;
    setStatus('Map: now press 1–0 for ' + btn.id.replace(/^btn/, ''));
  }, true);

  function toggleHints() {
    document.body.classList.toggle('show-hints');
    document.getElementById('btnHelpHints')?.classList.toggle('on', document.body.classList.contains('show-hints'));
  }
  helpBtn?.addEventListener('click', (e) => { e.preventDefault(); toggleHints(); });
  document.addEventListener('keydown', (e) => {
    const slash = e.code === 'Slash' || e.key === '/' || e.key === '?';
    if (!slash) return;
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    e.preventDefault();
    if (!e.repeat) toggleHints();
  });
}
