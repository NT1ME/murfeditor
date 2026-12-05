// Global keyboard shortcuts.

// True when the key press is going into a text or number box, where letters
// and most shortcuts must be left alone.

import { persistSession, pushUndo, redo, state, undo } from './state.js';
import { setStatus } from './midi-io.js';
import { haltPattern, pauseAll, resetAll, resetLists, sendStep108, setFollow } from './output.js';
import { maybeAutoSend, sendCurrentPattern } from './pattern-sysex.js';
import { buildBandMeta, buildGrid, renderGridCells } from './pattern-grid.js';
import { activeTab, flashBtn, setPerfMode, spanRange } from './performance.js';
import { clearArmed, collapseSelection, commitIfValueBox, controlInFocus, currentFocusEl, cycleAppTab, flattenFocus, focusControl, focusGrid, pageSections, resolveEls } from './tabs-and-focus.js';
import { applyKbdHints, loadDigitMap, writeDigitMap } from './help-and-hints.js';
import { CLOCK_DIVS, applyDivision, bumpBpm, clockPlay, clockStopDevice, cycleDivBank, jumpBankSlot, mapCustomSlot, punchOut, toggleClockArm } from './clock.js';
import { seqResizeFocusedBlock } from './sequencer.js';

function isTextEntry(el) {
  if (!el) return false;
  const tag = el.tagName || '';
  const ttype = el.type || '';
  return tag === 'TEXTAREA' || (tag === 'INPUT' && (ttype === 'text' || ttype === 'search' || ttype === 'number' || el.id === 'nameModalInput'));
}

// Shortcuts that work anywhere (transport, resets, tempo, division). Checked
// in order, first match wins and its default is prevented. `when` is the exact
// key combination; `help` is what it does, for the manual and the ? overlay.
const cmdOrCtrl = (e) => e.metaKey || e.ctrlKey;
const altOnly = (e) => e.altKey && !e.metaKey && !e.ctrlKey;
const GLOBAL_SHORTCUTS = [
  { help: 'Division: step through the list (focused Division menu)',
    when: (e) => e.target && e.target.id === 'divSelect' && e.key.startsWith('Arrow'),
    run: (e) => {
      const sel = e.target;
      const n = CLOCK_DIVS.length;
      let i = parseInt(sel.value, 10) || 0;
      i = (e.key === 'ArrowDown' || e.key === 'ArrowRight') ? Math.min(n - 1, i + 1) : Math.max(0, i - 1);
      sel.value = String(i);
      state.clock.div = i;
      applyDivision();
    } },
  { help: 'Cmd+Shift+Enter: play the loaded clip',
    when: (e) => e.key === 'Enter' && cmdOrCtrl(e) && e.shiftKey && !isTextEntry(e.target),
    run: () => document.getElementById('btnPlayClip')?.click() },
  { help: 'Cmd+Enter: Continue',
    when: (e) => e.key === 'Enter' && cmdOrCtrl(e) && !isTextEntry(e.target),
    run: () => clockPlay(false) },
  { help: 'Shift+Enter: Play from the start',
    when: (e) => e.key === 'Enter' && e.shiftKey && !isTextEntry(e.target),
    run: () => clockPlay(true) },
  { help: 'Option+Space: Pause all',
    when: (e) => e.code === 'Space' && e.altKey && !isTextEntry(e.target),
    run: () => pauseAll() },
  { help: 'Shift+Space: Stop',
    when: (e) => e.code === 'Space' && e.shiftKey && !isTextEntry(e.target),
    run: () => clockStopDevice() },
  { help: 'Option+Z: Reset all',
    when: (e) => altOnly(e) && e.code === 'KeyZ' && !isTextEntry(e.target),
    run: () => resetAll() },
  { help: 'Option+X: Reset lists',
    when: (e) => altOnly(e) && e.code === 'KeyX' && !isTextEntry(e.target),
    run: () => resetLists() },
  { help: 'Backslash: arm / punch out a recording',
    when: (e) => (e.key === '\\' || e.code === 'Backslash') && !isTextEntry(e.target),
    run: () => punchOut() },
  { help: 'Sequencer: Option+Left/Right resizes the focused block',
    when: (e) => altOnly(e) && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && activeTab() === 'sequencer' && !isTextEntry(e.target),
    run: (e) => seqResizeFocusedBlock(e.key === 'ArrowRight' ? 1 : -1) },
  { help: 'Cmd+B: cycle the Division bank',
    when: (e) => cmdOrCtrl(e) && !e.shiftKey && !e.altKey && (e.key === 'b' || e.key === 'B') && !isTextEntry(e.target),
    run: () => cycleDivBank() },
  { help: 'Cmd+1..0: jump to a Division slot in the bank (or assign it while mapping)',
    when: (e) => cmdOrCtrl(e) && !e.altKey && /^[0-9]$/.test(e.key),
    run: (e) => {
      const slot = e.key === '0' ? 9 : (parseInt(e.key, 10) - 1);
      if (state.mapMode) mapCustomSlot(slot);
      else jumpBankSlot(slot);
    } },
  { help: 'Cmd+[ / Cmd+]: tempo down / up',
    when: (e) => cmdOrCtrl(e) && !e.altKey && (e.code === 'BracketLeft' || e.code === 'BracketRight' || e.key === '[' || e.key === ']'),
    run: (e) => bumpBpm((e.code === 'BracketRight' || e.key === ']') ? 1 : -1) },
];

const clickId = (id) => document.getElementById(id)?.click();

// Cmd/Ctrl shortcuts that act on the current tab's buttons. Checked in order
// after the text-box guard; `k` is the lower-cased key. Several do different
// things per tab (clip / playlist / pattern library).
const CMD_SHORTCUTS = [
  { help: 'Cmd+X: delete the selected clip / playlist / clear all steps',
    when: (e, k) => k === 'x',
    run: () => {
      if (activeTab() === 'clock') clickId('btnDeleteClip');
      else if (activeTab() === 'playlist') clickId('btnPlDeleteList');
      else clickId('btnClearAll');
    } },
  { help: 'Cmd+S: save clip / playlist / pattern to the library; Cmd+Shift+S: save project',
    when: (e, k) => k === 's',
    run: (e) => {
      if (e.shiftKey) { clickId('btnSaveProject'); return; }
      if (activeTab() === 'clock') clickId('btnSaveClip');
      else if (activeTab() === 'playlist') clickId('btnPlSaveList');
      else clickId('btnSaveLibrary');
    } },
  { help: 'Cmd+O: load clip / playlist / pattern from the library; Cmd+Shift+O: open project',
    when: (e, k) => k === 'o',
    run: (e) => {
      if (e.shiftKey) { clickId('btnOpenProject'); return; }
      if (activeTab() === 'clock') clickId('btnLoadClip');
      else if (activeTab() === 'playlist') clickId('btnPlLoadList');
      else clickId('btnLoadLibrary');
    } },
  { help: 'Cmd+, / Cmd+.: previous / next Division',
    when: (e) => e.key === ',' || e.key === '.',
    run: (e) => {
      const sel = document.getElementById('divSelect');
      if (sel && sel.options.length) {
        const d = e.key === ',' ? -1 : 1;
        const n = Math.max(0, Math.min(sel.options.length - 1, sel.selectedIndex + d));
        if (n !== sel.selectedIndex) {
          sel.selectedIndex = n;
          sel.dispatchEvent(new Event('change', { bubbles: true }));
        }
        focusControl(sel);
      }
    } },
  { help: 'Cmd+I: initialise the pattern; Cmd+Shift+I: invert the selection',
    when: (e, k) => k === 'i' || e.code === 'KeyI',
    run: (e) => {
      if (e.shiftKey) clickId('btnInvertSel');
      else { clickId('btnInitPattern'); flashBtn('btnInitPattern'); }
    } },
  { help: 'Cmd+Shift+F: flip (mirror) the selection. Plain Cmd+F is swallowed so the browser Find box stays closed',
    when: (e, k) => k === 'f' || e.code === 'KeyF',
    run: (e) => { if (e.shiftKey) clickId('btnFlipSel'); } },
  { help: 'Cmd+A: select all bands',
    when: (e, k) => k === 'a',
    run: () => clickId('btnSelectAllBands') },
  { help: 'Cmd+C: copy the band selection; Cmd+Shift+C: copy the whole pattern',
    when: (e, k) => k === 'c',
    run: (e) => clickId(e.shiftKey ? 'btnCopyPattern' : 'btnCopyBand') },
  { help: 'Cmd+V: paste the band selection; Cmd+Shift+V: paste the whole pattern',
    when: (e, k) => k === 'v',
    run: (e) => clickId(e.shiftKey ? 'btnPastePattern' : 'btnPasteBand') },
];

// The keyboard handler runs these in order; each returns true when it
// handled the key (and so stops the chain), false to let the next one look.

// Number keys: assign a digit while mapping, or press the button mapped to it.
function handleDigitKeys(e) {
  if (state.mapMode && /^[0-9]$/.test(e.key)) {
    e.preventDefault();
    if (state.mapTarget) {
      const map = loadDigitMap();
      map[e.key] = state.mapTarget;
      writeDigitMap(map);
      applyKbdHints();
      setStatus('Digit ' + e.key + ' → ' + state.mapTarget);
      state.mapTarget = null;
      document.querySelectorAll('button.map-pick').forEach(b => b.classList.remove('map-pick'));
    }
    return true;
  }
  if (!e.metaKey && !e.ctrlKey && !e.altKey && /^[0-9]$/.test(e.key)) {
    const tab = activeTab();
    if (tab === 'stack' || tab === 'keyboard') { /* digits are notes / unused */ }
    else {
      const id = loadDigitMap()[e.key];
      if (id) {
        e.preventDefault();
        document.getElementById(id)?.click();
        return true;
      }
    }
  }
  return false;
}

// Cmd+Z undo/redo, ` to change page, G to focus the grid.
function handleUndoPageGridKeys(e) {
  if ((e.metaKey || e.ctrlKey) && (e.key === 'z' || e.key === 'Z')) {
    e.preventDefault();
    if (e.shiftKey) {
      flashBtn('btnRedo');
      redo();
    } else {
      flashBtn('btnUndo');
      undo();
    }
    return true;
  }
  if (e.key === '`' || e.code === 'Backquote') {
    e.preventDefault();
    cycleAppTab(e.shiftKey ? -1 : 1);
    clearArmed();
    return true;
  }
  if (e.key === 'g' || e.key === 'G') {
    if (e.metaKey || e.ctrlKey || e.altKey) { /* fall through */ }
    else {
      e.preventDefault();
      const cur = currentFocusEl();
      if (cur && cur.id && cur.id !== 'patternGrid') state.lastTabId = cur.id;
      else if (cur && cur.dataset && cur.dataset.band != null) state.lastTabId = 'bandlen-' + cur.dataset.band;
      else if (cur && cur.dataset && cur.dataset.len) state.lastTabId = 'btnSet' + cur.dataset.len;
      else if (cur && cur.dataset && cur.dataset.fit) state.lastTabId = 'btnFit' + cur.dataset.fit;
      commitIfValueBox(cur);
      focusGrid();
      return true;
    }
  }
  return false;
}

// Tab, Shift+Tab, Option+Tab (sections), Ctrl+Tab (pages).
function handleTabKey(e) {
  if (e.key === 'Tab') {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      cycleAppTab(e.shiftKey ? -1 : 1);
      clearArmed();
      return true;
    }
    if (e.altKey) {
      const secs = pageSections();
      if (!secs.length) return;
      let si = secs.findIndex(s => resolveEls(s).includes(currentFocusEl()));
      if (si < 0) si = e.shiftKey ? 0 : -1;
      si = (si + (e.shiftKey ? -1 : 1) + secs.length) % secs.length;
      focusControl(resolveEls(secs[si])[0]);
      return true;
    }
    const cur = currentFocusEl();
    const onGrid = !cur || cur === document.body || cur.id === 'patternGrid' || cur.id === 'app';
    if (onGrid && state.lastTabId) {
      let resume = document.getElementById(state.lastTabId);
      if (!resume && String(state.lastTabId).startsWith('bandlen-')) {
        resume = document.querySelector('#bandMeta input[data-band="' + state.lastTabId.split('-')[1] + '"]');
      }
      if (resume) { focusControl(resume); return; }
    }
    if (cur && cur.closest && cur.closest('#bandMeta') && cur.dataset.band != null) {
      const b = parseInt(cur.dataset.band, 10);
      commitIfValueBox(cur);
      renderGridCells();
      const leaving = (!e.shiftKey && b === 7) || (e.shiftKey && b === 0);
      if (leaving) {
        const list = flattenFocus();
        const i = list.indexOf(cur);
        const next = list[(i < 0 ? 0 : i + (e.shiftKey ? -1 : 1) + list.length) % list.length];
        focusControl(next);
        return true;
      }
      const nextB = e.shiftKey ? b - 1 : b + 1;
      const fresh = document.querySelector('#bandMeta input[data-band="' + nextB + '"]');
      if (fresh) {
        fresh.focus();
        fresh.select();
        state.armedEl = fresh;
        document.querySelectorAll('.kb-armed').forEach(n => n.classList.remove('kb-armed'));
        fresh.classList.add('kb-armed');
      }
      return true;
    }
    const list = flattenFocus();
    if (!list.length) return;
    const i = list.indexOf(cur);
    const next = list[(i < 0 ? 0 : i + (e.shiftKey ? -1 : 1) + list.length) % list.length];
    focusControl(next);
    return true;
  }
  return false;
}

// A focused ("armed") dropdown takes the arrows; Enter presses the armed button.
function handleArmedKeys(e) {
  if (state.armedEl && state.armedEl.tagName === 'SELECT' &&
      (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
    e.preventDefault();
    const sel = state.armedEl;
    const d = (e.key === 'ArrowUp' || e.key === 'ArrowLeft') ? -1 : 1;
    const n = Math.max(0, Math.min(sel.options.length - 1, sel.selectedIndex + d));
    if (n !== sel.selectedIndex) {
      sel.selectedIndex = n;
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    }
    return true;
  }
  const enterEl = e.target;
  const importEnter = enterEl && (enterEl.id === 'btnImportSyx' || enterEl.id === 'importSyx' || enterEl.closest?.('#btnImportSyx'));
  if (importEnter && (e.key === 'Enter' || e.key === 'Return')) {
    document.getElementById('btnImportSyx')?.classList.add('pressed');
    setTimeout(() => document.getElementById('btnImportSyx')?.classList.remove('pressed'), 220);
    return true;
  }
  if (state.armedEl && e.key === 'Enter' && state.armedEl.tagName !== 'INPUT') {
    e.preventDefault();
    state.armedEl.click();
    return true;
  }
  return false;
}

// Pattern-editor keys that need no modifier: zoom, step jumps, band lengths,
// Seq Write. `k` is the lower-cased key.
function handlePatternKeys(e, k) {
  if (e.key === '-' || e.key === '_') {
    if (activeTab() === 'pattern' && !isTextEntry(e.target)) {
      e.preventDefault();
      document.getElementById('btnZoomOut')?.click();
    }
    return true;
  }
  if (e.key === '=' || e.key === '+') {
    if (activeTab() === 'pattern' && !isTextEntry(e.target)) {
      e.preventDefault();
      document.getElementById('btnZoomIn')?.click();
    }
    return true;
  }
  if (e.key === '[' || e.key === ']') {
    if (activeTab() === 'pattern' && !isTextEntry(e.target) && !controlInFocus()) {
      e.preventDefault();
      state.focusedStep = e.key === '[' ? 1 : 64;
      state.selectedSteps = [state.focusedStep];
      state.stepAnchor = state.focusedStep;
      buildGrid();
    }
    return true;
  }
  if (e.key === ';' || e.key === ':' || e.key === "'" || e.key === '"') {
    if (activeTab() === 'pattern' && !isTextEntry(e.target) && !controlInFocus()) {
      e.preventDefault();
      const d = (e.key === "'" || e.key === '"') ? 8 : -8;
      state.focusedStep = Math.max(1, Math.min(64, (state.focusedStep || 1) + d));
      state.selectedSteps = [state.focusedStep];
      state.stepAnchor = state.focusedStep;
      buildGrid();
    }
    return true;
  }
  if (k === ',' || k === '.' || e.code === 'Comma' || e.code === 'Period') {
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (activeTab() !== 'pattern') return;
    e.preventDefault();
    pushUndo();
    const one = !(state.selectedBands && state.selectedBands.length > 1);
    const targets = one
      ? [state.focusedBand ?? state.selectedBands[0] ?? 0]
      : state.selectedBands;
    const lensSrc = one ? state.pattern.bands.map(b => b.length) : targets.map(i => state.pattern.bands[i].length);
    const dest = (k === ',' || e.code === 'Comma') ? Math.min(...lensSrc) : Math.max(...lensSrc);
    targets.forEach(i => { state.pattern.bands[i].length = dest; });
    persistSession();
    maybeAutoSend();
    renderGridCells();
    buildBandMeta();
    setStatus((k === ',' || e.code === 'Comma') ? 'Lengths → shortest (' + dest + ')' : 'Lengths → longest (' + dest + ')');
    return true;
  }
  if (k === 'n' && activeTab() === 'pattern') {
    document.getElementById('btnSeqWrite')?.click();
    return true;
  }
  if (state.seqWrite && activeTab() === 'pattern') {
    const stamp = 'qwertyhj';
    if (stamp.includes(k)) {
      e.preventDefault();
      const band = stamp.indexOf(k);
      const step = state.focusedStep || 1;
      pushUndo();
      const b = state.pattern.bands[band];
      if (b.steps.has(step)) b.steps.delete(step);
      else {
        b.steps.add(step);
        if (step > b.length) b.length = step;
      }
      persistSession();
      renderGridCells();
      buildBandMeta();
      setStatus('Seq band ' + (band + 1) + ' @ ' + step);
      return true;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      state.focusedStep = Math.min(64, (state.focusedStep || 1) + 1);
      state.selectedSteps = [state.focusedStep];
      state.stepAnchor = state.focusedStep;
      buildGrid();
      return true;
    }
  }
  return false;
}

// Single-letter toggles and commands (B, L, M, P, A, I, F, T, N, G, Z, C, X, O...).
function handlePlainKeys(e, k) {
  // Cmd/Ctrl + a letter belongs to the browser (print, new tab...) unless
  // CMD_SHORTCUTS claimed it above. (Cmd+arrows are handled below.)
  if ((e.metaKey || e.ctrlKey) && /^[a-z]$/.test(k)) return;
  if (k === 'b') document.getElementById('togBypass')?.click();
  else if (k === 'l') document.getElementById('togLfo')?.click();
  else if (k === 'm') document.getElementById('togFreq')?.click();
  else if (k === 's' && e.shiftKey) { e.preventDefault(); document.getElementById('togStaccato')?.click(); }
  else if (k === 'p') {
    flashBtn('btnSendPattern');
    sendCurrentPattern();
  }
  else if (k === 'a' && activeTab() !== 'keyboard' && activeTab() !== 'stack') document.getElementById('btnAutoSend')?.click();
  else if (k === 'i' && activeTab() === 'pattern') document.getElementById('btnInvert')?.click();
  else if (k === 'f') {
    if (e.shiftKey) { e.preventDefault(); setFollow(!state.follow); }
    else if (activeTab() === 'pattern') document.getElementById('btnFlip')?.click();
  }
  else if (k === 't') {
    if (activeTab() === 'clock') document.getElementById('btnTapTempo')?.click();
  }
  else if (k === 'n' && (activeTab() === 'keyboard' || activeTab() === 'stack')) {
    const id = activeTab() === 'stack' ? 'btnStackPriority' : 'btnNotePriority';
    document.getElementById(id)?.click();
  }
  else if (k === 'g') {
    e.preventDefault();
    clearArmed();
    try { document.activeElement?.blur(); } catch (err) { /* nothing focused */ }
    if (activeTab() === 'pattern') focusGrid();
    setStatus('Focus released');
  }
  else if (k === 'z') {
    document.getElementById('btnGlobalPatternReset')?.click();
    flashBtn('btnGlobalPatternReset');
  }
  else if (k === 'c') {
    if (e.shiftKey) {
      e.preventDefault();
      toggleClockArm();
    } else {
      document.getElementById('btnGlobalClockReset')?.click();
      flashBtn('btnGlobalClockReset');
    }
  }
  else if (k === 'x') {
    if (e.shiftKey) haltPattern();
    else {
      sendStep108();
      flashBtn('btnStopPattern');
    }
  }
  else if (k === 'escape' || k === 'u') {
    collapseSelection();
    buildGrid();
  }
  else if (k === 'o') {
    e.preventDefault();
    const steps = state.selectedSteps.length ? state.selectedSteps : [state.focusedStep];
    pushUndo();
    let turnOn = false;
    state.selectedBands.forEach(i => {
      steps.forEach(s => {
        if (!state.pattern.bands[i].steps.has(s)) turnOn = true;
      });
    });
    state.selectedBands.forEach(i => {
      const band = state.pattern.bands[i];
      steps.forEach(s => {
        if (s > band.length) band.length = Math.min(64, s);
        if (turnOn) band.steps.add(s);
        else band.steps.delete(s);
      });
    });
    persistSession();
    maybeAutoSend();
    buildGrid();
  }
  else if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    if (activeTab() === 'keyboard' && !e.shiftKey && !e.altKey && !e.metaKey && !e.ctrlKey &&
        (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      const order = ['triggered', 'sustained', 'mute', 'step'];
      let i = order.indexOf(state.perfMode);
      if (i < 0) i = 0;
      i = e.key === 'ArrowRight' ? (i + 1) % 4 : (i + 3) % 4;
      setPerfMode(order[i]);
      return;
    }
    if (controlInFocus()) return;
    e.preventDefault();
    const cmd = e.metaKey || e.ctrlKey;
    const shift = e.shiftKey;
    const alt = e.altKey;
    const dirV = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    const dirH = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (typeof state.focusedBand !== 'number') {
      state.focusedBand = state.selectedBands[state.selectedBands.length - 1] ?? 0;
    }
    if (alt && dirH) {
      pushUndo();
      const targets = state.selectedBands.length ? state.selectedBands : [state.focusedBand];
      targets.forEach(i => {
        const band = state.pattern.bands[i];
        band.length = Math.max(1, Math.min(64, band.length + dirH));
      });
      persistSession();
      maybeAutoSend();
    } else if (cmd && dirV) {
      const src = state.selectedBands.slice();
      const blocked = dirV > 0 ? Math.max(...src) >= 7 : Math.min(...src) <= 0;
      if (!blocked) {
        state.selectedBands = src.map(i => i + dirV);
        state.focusedBand += dirV;
        state.bandAnchor += dirV;
      }
    } else if (cmd && dirH) {
      const src = (state.selectedSteps.length ? state.selectedSteps : [state.focusedStep]).slice();
      const blocked = dirH > 0 ? Math.max(...src) >= 64 : Math.min(...src) <= 1;
      if (!blocked) {
        state.selectedSteps = src.map(s => s + dirH);
        state.focusedStep += dirH;
        state.stepAnchor += dirH;
      }
    } else if (shift && dirV) {
      state.focusedBand = Math.max(0, Math.min(7, state.focusedBand + dirV));
      state.selectedBands = spanRange(state.bandAnchor, state.focusedBand);
    } else if (shift && dirH) {
      state.focusedStep = Math.max(1, Math.min(64, state.focusedStep + dirH));
      state.selectedSteps = spanRange(state.stepAnchor, state.focusedStep);
    } else if (dirV) {
      state.focusedBand = Math.max(0, Math.min(7, state.focusedBand + dirV));
      state.selectedBands = [state.focusedBand];
      state.bandAnchor = state.focusedBand;
    } else if (dirH) {
      state.focusedStep = Math.max(1, Math.min(64, state.focusedStep + dirH));
      state.selectedSteps = [state.focusedStep];
      state.stepAnchor = state.focusedStep;
    }
    buildGrid();
  }
}

export function initShortcuts() {
  document.addEventListener('keydown', (e) => {
    for (const sc of GLOBAL_SHORTCUTS) {
      if (sc.when(e)) { e.preventDefault(); sc.run(e); return; }
    }
    if (isTextEntry(e.target) && e.key !== 'Tab' && !(e.metaKey || e.ctrlKey)) return;
    if (handleDigitKeys(e)) return;
    if (handleUndoPageGridKeys(e)) return;
    if (handleTabKey(e)) return;
    if (handleArmedKeys(e)) return;
    const tag = (e.target && e.target.tagName) || '';
    const ttype = (e.target && e.target.type) || '';
    const textField = tag === 'TEXTAREA' || (tag === 'INPUT' && (ttype === 'text' || ttype === 'search' || e.target.id === 'nameModalInput'));
    if (textField) return;
    const typingKey = e.key === 'Backspace' || e.key === 'Delete' || e.key === 'Enter' ||
      e.key.startsWith('Arrow') || e.key === '.' || /^[0-9]$/.test(e.key);
    if (tag === 'INPUT' && typingKey) return;
    const k = e.key.toLowerCase();
    if (cmdOrCtrl(e)) {
      const sc = CMD_SHORTCUTS.find((c) => c.when(e, k));
      if (sc) { e.preventDefault(); sc.run(e); return; }
    }
    if (handlePatternKeys(e, k)) return;
    handlePlainKeys(e, k);
  });
}
