// Pattern grid: rendering cells, pointer editing, band lengths.

// ---------- Pattern Grid UI ----------

import { BAND_FREQ_TOP_TO_BOTTOM, persistSession, pushUndo, state } from './state.js';
import { followerCol } from './output.js';
import { maybeAutoSend } from './pattern-sysex.js';

export function buildGrid() {
  renderGridCells();
  if (!document.activeElement || !document.activeElement.closest || !document.activeElement.closest('#bandMeta')) {
    buildBandMeta();
  }
}

function setStepReadout(step) {
  const el = document.getElementById('stepReadout');
  if (el) el.textContent = 'Step ' + step;
}
function updateStepReadoutFromCaret() {
  setStepReadout(state.focusedStep || 1);
}
export function renderGridCells() {
  const grid = document.getElementById('patternGrid');
  grid.innerHTML = '';
  const vis = state.visibleSteps || 64;
  grid.style.gridTemplateColumns = `86px repeat(${vis}, var(--cell))`;
  if (!grid.dataset.hoverBound) {
    grid.dataset.hoverBound = '1';
    grid.addEventListener('pointerleave', updateStepReadoutFromCaret);
  }
  updateStepReadoutFromCaret();

  const corner = document.createElement('div');
  corner.className = 'grid-label corner';
  corner.textContent = 'Bass\nMids';
  grid.appendChild(corner);
  for (let s = 1; s <= vis; s++) {
    const h = document.createElement('div');
    h.className = 'grid-label';
    h.textContent = (s === 1 || s % 8 === 0 || s === vis) ? String(s) : '';
    grid.appendChild(h);
  }

  for (let b = 0; b < 8; b++) {
    const label = document.createElement('div');
    label.className = 'grid-label band band' + b + (state.selectedBands.includes(b) ? ' selected' : '');
    const freq = BAND_FREQ_TOP_TO_BOTTOM[b];
    label.innerHTML = '<span class="bname">Band ' + (b + 1) + '</span><span class="freq">' + freq[0] + '</span><span class="freq">' + freq[1] + '</span>';
    label.title = 'Bass ' + freq[0] + ' / Mids ' + freq[1] + ' — tap to select, tap again to add/remove';
    label.addEventListener('click', (ev) => {
      if (ev.shiftKey) {
        const already = state.selectedBands.includes(b);
        if (already) {
          if (state.selectedBands.length > 1) {
            state.selectedBands = state.selectedBands.filter(x => x !== b);
          }
        } else {
          state.selectedBands.push(b);
        }
        if (!state.selectedBands.includes(state.focusedBand)) {
          const near = state.selectedBands.slice().sort((a,c) => Math.abs(a - b) - Math.abs(c - b))[0];
          state.focusedBand = near ?? 0;
        }
        state.bandAnchor = state.focusedBand;
      } else {
        state.selectedBands = [b];
        state.focusedBand = b;
        state.bandAnchor = b;
      }
      buildGrid();
    });
    grid.appendChild(label);

    for (let s = 1; s <= vis; s++) {
      const cell = document.createElement('div');
      cell.className = 'cell band' + b;
      cell.dataset.band = b;
      cell.dataset.step = s;
      if (state.pattern.bands[b].steps.has(s)) cell.classList.add('on');
      if (s > state.pattern.bands[b].length) cell.classList.add('out');
      if (!state.follow && state.selectedSteps.includes(s) && state.selectedBands.includes(b)) cell.classList.add('cursor');
      if (!state.follow && b === state.focusedBand && s === state.focusedStep) cell.classList.add('caret');
      if (state.follow && s === followerCol(b)) cell.classList.add('playhead');
      if (s === state.pattern.bands[b].length) {
        const grip = document.createElement('div');
        grip.className = 'len-grip';
        grip.title = 'Drag to set band length';
        grip.addEventListener('pointerdown', onLenGrip);
        cell.appendChild(grip);
      }
      cell.addEventListener('pointerdown', onCellPointer);
      cell.addEventListener('pointerenter', () => setStepReadout(s));
      grid.appendChild(cell);
    }
  }
}

export function buildBandMeta() {
  const wrap = document.getElementById('bandMeta');
  wrap.innerHTML = '';
  for (let b = 0; b < 8; b++) {
    const lab = document.createElement('label');
    lab.className = 'band' + b;
    lab.textContent = 'Band ' + (b + 1) + ' ';
    const inp = document.createElement('input');
    inp.type = 'number';
    inp.min = 1;
    inp.max = 64;
    inp.value = state.pattern.bands[b].length;
    inp.dataset.band = b;
    inp.id = 'bandlen-' + b;
    inp.addEventListener('focus', () => {
      inp.select();
      state.armedEl = inp;
      inp.classList.add('kb-armed');
    });
    const applyLen = () => {
      let v = parseInt(inp.value, 10) || 1;
      v = Math.max(1, Math.min(64, v));
      state.pattern.bands[b].length = v;
      inp.value = v;
      persistSession();
      maybeAutoSend();
      renderGridCells();
    };
    inp.addEventListener('change', applyLen);
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        applyLen();
        inp.select();
      }
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        const d = e.key === 'ArrowUp' ? 1 : -1;
        inp.value = Math.max(1, Math.min(64, (parseInt(inp.value, 10) || 1) + d));
        applyLen();
      }
    });
    lab.appendChild(inp);
    wrap.appendChild(lab);
  }
}

let paintMode = null; // true = turn on, false = turn off

function onLenGrip(e) {
  e.preventDefault();
  e.stopPropagation();
  const cell = e.target.parentElement;
  const band = parseInt(cell.dataset.band, 10);
  pushUndo();
  const apply = (ev) => {
    const el = document.elementFromPoint(ev.clientX, ev.clientY);
    if (!el) return;
    const hit = el.classList.contains('cell') ? el : el.closest('.cell');
    if (!hit) return;
    const s = parseInt(hit.dataset.step, 10);
    if (!s) return;
    const next = Math.max(1, Math.min(64, s));
    if (state.pattern.bands[band].length !== next) {
      state.pattern.bands[band].length = next;
      buildGrid();
    }
  };
  const up = () => {
    window.removeEventListener('pointermove', apply);
    window.removeEventListener('pointerup', up);
    persistSession();
    maybeAutoSend();
  };
  window.addEventListener('pointermove', apply);
  window.addEventListener('pointerup', up);
}

function onCellPointer(e) {
  if (state.follow) return;
  e.preventDefault();
  const band = parseInt(e.target.dataset.band, 10);
  const step = parseInt(e.target.dataset.step, 10);
  state.focusedStep = step;
  state.focusedBand = band;
  if (e.shiftKey) {
    if (state.selectedSteps.includes(step)) {
      if (state.selectedSteps.length > 1) {
        state.selectedSteps = state.selectedSteps.filter(s => s !== step);
      }
    } else {
      state.selectedSteps.push(step);
    }
    if (!state.selectedBands.includes(band)) state.selectedBands.push(band);
    buildGrid();
    return;
  }
  if (!state.selectedBands.includes(band)) state.selectedBands = [band];
  state.selectedSteps = [step];
  state.bandAnchor = band;
  state.stepAnchor = step;
  if (step > state.pattern.bands[band].length) return;
  pushUndo();
  const steps = state.pattern.bands[band].steps;
  paintMode = !steps.has(step);
  toggleStep(band, step, paintMode);

  const move = (ev) => {
    const el = document.elementFromPoint(ev.clientX, ev.clientY);
    if (el && el.classList.contains('cell')) {
      const b = parseInt(el.dataset.band, 10);
      const s = parseInt(el.dataset.step, 10);
      if (s <= state.pattern.bands[b].length) toggleStep(b, s, paintMode);
    }
  };
  const up = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    paintMode = null;
    persistSession();
    maybeAutoSend();
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
}

function toggleStep(band, step, on) {
  const steps = state.pattern.bands[band].steps;
  if (on) steps.add(step);
  else steps.delete(step);
  const cell = document.querySelector(`.cell[data-band="${band}"][data-step="${step}"]`);
  if (cell) cell.classList.toggle('on', on);
}
