// Tabs, focus management, confirm/name modals.

// ---------- Tabs ----------

import { state } from './state.js';
import { renderMidiLogAll } from './midi-log.js';
import { renderMidiTab } from './midi-tab.js';
import { unstickPerfUi } from './output.js';
import { fitVisibleSteps } from './pattern-toolbar.js';
import { activeTab } from './performance.js';
import { toggleUiOn } from './library.js';
import { applyKbdHints } from './help-and-hints.js';
import { refreshPlaylistMenus } from './playlist.js';
import { renderSeqGrid } from './sequencer.js';

function restoreTogglesFromCcs() {
  if (!state.ccs) return;
  document.querySelectorAll('button.toggle[data-cc]').forEach(el => {
    const cc = el.dataset.cc;
    if (state.ccs[cc] == null) return;
    el.classList.toggle('on', toggleUiOn(parseInt(cc,10), state.ccs[cc]));
  });
}
function showTab(name) {
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === name));
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + name));
  restoreTogglesFromCcs();
  applyKbdHints();
  if (name === 'pattern') {
    setTimeout(() => fitVisibleSteps(state.visibleSteps || 64), 40);
  }
  if (name === 'playlist') refreshPlaylistMenus();
  if (name === 'sequencer') renderSeqGrid();
  if (name === 'log') renderMidiLogAll();
  if (name === 'midi') renderMidiTab();
  unstickPerfUi();
}

export function cycleAppTab(dir) {
  const order = ['main', 'pattern', 'keyboard', 'stack', 'clock', 'playlist', 'sequencer', 'log', 'midi'];
  const cur = document.querySelector('.tab.active')?.dataset.tab || 'main';
  let i = order.indexOf(cur);
  if (i < 0) i = 0;
  showTab(order[(i + dir + order.length) % order.length]);
}

export function collapseSelection() {
  const fb = typeof state.focusedBand === 'number' ? state.focusedBand : 0;
  const fs = state.focusedStep || 1;
  state.focusedBand = fb;
  state.focusedStep = fs;
  state.selectedBands = [fb];
  state.selectedSteps = [fs];
  state.bandAnchor = fb;
  state.stepAnchor = fs;
}

export function initTabs() {
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => showTab(tab.dataset.tab));
  });
}

export function pageSections() {
  const tab = activeTab();
  const clockSec = { box: document.getElementById('clockCluster'), els: ['btnClockArm', 'btnPlay', 'btnClockStop', 'btnContinue', 'btnPauseAll', 'btnRecord', 'btnPlayClip', 'bpmBox', 'divSelect', 'btnResetLists'] };
  const resetSec = { box: document.getElementById('resetCluster'), els: ['btnGlobalPatternReset', 'btnHaltPattern', 'btnStopPattern', 'btnGlobalClockReset', 'btnResetAll', 'btnMapMode', 'btnMapExternal', 'btnHelpHints'] };
  if (tab === 'main') {
    return [
      { box: document.getElementById('midiCluster'), els: ['midiPort', 'btnRefreshMidi', 'midiChannel'] },
      clockSec, resetSec,
      { box: document.querySelector('#view-main .panel'), els: ['pcPattern', 'togFreq', 'togLfo', 'togBypass', 'togStaccato', 'togClockSync'] },
      { box: document.getElementById('panelMainControls'), els: () => [
        ...document.querySelectorAll('#panelMainControls .cc-slider, #panelMainControls .value-input'),
        document.getElementById('btnPatternReset'),
        document.getElementById('btnSendPanel')
      ].filter(Boolean) },
      { box: document.getElementById('panelFilters'), els: () => [...document.querySelectorAll('#panelFilters .cc-slider, #panelFilters .value-input')] }
    ];
  }
  if (tab === 'pattern') {
    return [
      clockSec, resetSec,
      { box: null, els: ['patternSlot', 'patternLfo'] },
      { box: document.querySelector('.tgroup.edit'), els: ['btnSendPattern', 'btnAutoSend', 'btnSeqWrite', 'btnFollow', 'btnUndo', 'btnRedo', 'btnClearAll', 'btnInvert', 'btnFlip', 'btnInvertSel', 'btnFlipSel'] },
      { box: document.querySelector('.tgroup.set'), els: () => [document.getElementById('btnSelectAllBands'), document.getElementById('btnClearBandSel'), ...document.querySelectorAll('.tgroup.set [data-len]')] },
      { box: document.querySelector('.tgroup.fit'), els: () => [...document.querySelectorAll('.tgroup.fit [data-fit]')] },
      { box: document.querySelector('.tgroup.zoom'), els: ['btnZoomOut', 'btnZoomIn'] },
      { box: document.getElementById('bandMeta'), els: () => [...document.querySelectorAll('#bandMeta input')] },
      { box: document.querySelector('.tgroup.clip'), els: ['btnCopyPattern', 'btnPastePattern', 'btnCopyBand', 'btnPasteBand', 'btnInitPattern'] },
      { box: document.querySelector('.tgroup.rowops'), els: ['btnClearSteps', 'btnInitBands', 'btnRandSteps', 'btnRandLen', 'btnRandBoth', 'btnSaveRow', 'rowLibrary', 'btnLoadRow', 'btnDeleteRow'] },
      { box: document.querySelector('.tgroup.files'), els: ['btnExportSyx', 'btnExportLibrary', 'btnImportSyx'] },
      { box: document.querySelector('.tgroup.lib'), els: ['librarySearch', 'patternLibrary', 'sendAsSlot', 'btnLoadLibrary', 'btnSaveLibrary', 'btnDeleteLibrary', 'btnDeleteAllLibrary'] }
    ];
  }
  if (tab === 'keyboard') {
    return [clockSec, resetSec, { box: document.querySelector('#view-keyboard .panel'), els: () => [...document.querySelectorAll('#view-keyboard [data-mode]'), document.getElementById('btnNoteReset'), document.getElementById('btnNotePriority'), document.getElementById('btnLatch')] }];
  }
  if (tab === 'stack') {
    return [clockSec, resetSec, { box: document.querySelector('#view-stack .panel'), els: ['btnStackReset', 'btnStackPriority', 'btnStackLatch'] }];
  }
  if (tab === 'clock') {
    return [clockSec, resetSec, { box: document.getElementById('projectCluster'), els: ['btnSaveProject', 'btnOpenProject'] }, { box: document.querySelector('#view-clock .panel'), els: ['btnTapTempo', 'clipSelect', 'btnSaveClip', 'btnLoadClip', 'btnDeleteClip', 'btnClDeleteAllLib', 'clipBpmBox', 'clipBarsBox', 'btnClipLoop', 'btnClipOnce', 'btnClipHalt'] }];
  }
  if (tab === 'playlist') {
    return [
      clockSec, resetSec,
      { box: document.getElementById('projectCluster'), els: ['btnSaveProject', 'btnOpenProject', 'btnSendState'] },
      { box: document.querySelector('.tgroup.pllib'), els: ['plListSelect', 'btnPlSaveList', 'btnPlLoadList', 'btnPlDeleteList', 'btnPlDeleteAllLib', 'btnPlExportList', 'btnPlImportList'] },
      { box: document.querySelector('.tgroup.dump'), els: ['btnPlDump', 'btnPlSendRow', 'btnPlSendAll'] },
      { box: document.querySelector('.tgroup.chain'), els: ['btnPlChain', 'btnSetChain', 'btnResetListsPl'] },
      { box: document.querySelector('.tgroup.plplay'), els: ['plRowCount', 'btnPlLoop', 'btnPlOnce', 'btnPlHalt'] },
      { box: document.getElementById('plPatRows'), els: () => [...document.querySelectorAll('#plPatRows select, #plPatRows input')] },
      { box: document.querySelector('.tgroup.clplay'), els: ['plClipCount', 'btnClLoop', 'btnClOnce', 'btnClHalt'] },
      { box: document.getElementById('plClipRows'), els: () => [...document.querySelectorAll('#plClipRows select, #plClipRows input')] }
    ];
  }
  return [clockSec, resetSec];
}

export function resolveEls(sec) {
  if (typeof sec.els === 'function') return sec.els().filter(Boolean);
  return sec.els.map(id => document.getElementById(id)).filter(Boolean);
}

export function flattenFocus() {
  return pageSections().flatMap(resolveEls);
}

function markSectionFor(el) {
  document.querySelectorAll('.section-focus').forEach(n => n.classList.remove('section-focus'));
  const sec = pageSections().find(s => resolveEls(s).includes(el));
  if (sec && sec.box) sec.box.classList.add('section-focus');
}

export function clearArmed() {
  document.querySelectorAll('.kb-armed').forEach(n => n.classList.remove('kb-armed'));
  state.armedEl = null;
}

export function currentFocusEl() {
  return state.armedEl || document.activeElement;
}

export function commitIfValueBox(el) {
  if (!el || el.tagName !== 'INPUT') return;
  if (el.type === 'number' || el.type === 'range') {
    const sl = el.classList.contains('cc-slider') ? el : el.parentElement && el.parentElement.querySelector('.cc-slider');
    const now = String(parseInt(el.value, 10) || 0);
    if (sl && sl.dataset.sent === now) return;
  }
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

export function focusControl(el) {
  if (!el) return;
  const prev = currentFocusEl();
  if (prev && prev !== el) {
    commitIfValueBox(prev);
    try { prev.blur(); } catch (err) { /* element removed from the DOM */ }
  }
  clearArmed();
  el.classList.add('kb-armed');
  state.armedEl = el;
  if (el.id === 'importSyx') document.getElementById('btnImportSyx')?.classList.add('kb-armed');
  if (el.tagName === 'SELECT') {
    markSectionFor(el);
    return;
  }
  el.focus();
  if (el.tagName === 'INPUT' && (el.type === 'number' || el.type === 'search' || el.type === 'text')) el.select();
  markSectionFor(el);
}

export function controlInFocus() {
  const el = document.activeElement;
  if (!el || el === document.body || el.id === 'patternGrid') return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'BUTTON';
}

export function focusGrid() {
  clearArmed();
  const g = document.getElementById('patternGrid');
  if (g) { g.setAttribute('tabindex', '-1'); g.focus(); }
  document.querySelectorAll('.section-focus').forEach(n => n.classList.remove('section-focus'));
}

let confirmCb = null;
export function openConfirm(msg, onYes) {
  const modal = document.getElementById('confirmModal');
  const yes = document.getElementById('confirmYes');
  const no = document.getElementById('confirmNo');
  document.getElementById('confirmMsg').textContent = msg;
  confirmCb = onYes;
  modal.classList.add('show');
  yes.classList.add('pressed');
  no.classList.remove('pressed');
  yes.focus();
}
function closeConfirm(ok) {
  const modal = document.getElementById('confirmModal');
  modal.classList.remove('show');
  const cb = confirmCb;
  confirmCb = null;
  if (ok && cb) cb();
}
let nameCb = null;
export function openNameModal(def, onOk) {
  const modal = document.getElementById('nameModal');
  const inp = document.getElementById('nameModalInput');
  nameCb = onOk;
  inp.value = def || '';
  modal.classList.add('show');
  setTimeout(() => { inp.focus(); inp.select(); }, 30);
}
function closeNameModal(ok) {
  const modal = document.getElementById('nameModal');
  const inp = document.getElementById('nameModalInput');
  modal.classList.remove('show');
  const cb = nameCb;
  nameCb = null;
  const name = (inp.value || '').trim();
  if (ok && name && cb) cb(name);
}
export function initConfirm() {
  const yes = document.getElementById('confirmYes');
  const no = document.getElementById('confirmNo');
  yes.addEventListener('click', () => closeConfirm(true));
  no.addEventListener('click', () => closeConfirm(false));
  document.getElementById('nameOk').addEventListener('click', () => closeNameModal(true));
  document.getElementById('nameCancel').addEventListener('click', () => closeNameModal(false));
  document.getElementById('nameModalInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); closeNameModal(true); }
    if (e.key === 'Escape') { e.preventDefault(); closeNameModal(false); }
  });
  document.addEventListener('keydown', (e) => {
    if (document.getElementById('nameModal').classList.contains('show')) {
      if (e.key === 'Escape') { e.preventDefault(); closeNameModal(false); }
      return;
    }
    if (!document.getElementById('confirmModal').classList.contains('show')) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      e.stopPropagation();
      if (document.activeElement === yes) { no.focus(); yes.classList.remove('pressed'); no.classList.add('pressed'); }
      else { yes.focus(); no.classList.remove('pressed'); yes.classList.add('pressed'); }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      closeConfirm(document.activeElement === no ? false : true);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      closeConfirm(false);
    }
  }, true);
}
