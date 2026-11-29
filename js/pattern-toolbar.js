// Pattern toolbar and the pattern editor's keyboard commands.
// (Classic script: shares one global scope with the other js/*.js files; load order is in index.html.)

// ---------- Pattern toolbar ----------
function initPatternToolbar() {
  const slot = document.getElementById('patternSlot');
  for (let i = 1; i <= 24; i++) {
    if (i === 1 || i === 13) continue;
    const opt = document.createElement('option');
    opt.value = i;
    opt.textContent = i + (i <= 12 ? ' Bass' : ' Mids');
    if (i === 12) opt.selected = true;
    slot.appendChild(opt);
  }
  slot.addEventListener('change', () => {
    state.pattern.slot = parseInt(slot.value, 10);
    maybeAutoSend();
  });

  const lfoBox = document.getElementById('patternLfo');
  const applyLfo = () => {
    let v = parseInt(lfoBox.value, 10) || 0;
    v = Math.max(0, Math.min(255, v));
    state.pattern.lfo = v;
    lfoBox.value = v;
    maybeAutoSend();
  };
  lfoBox.addEventListener('focus', () => lfoBox.select());
  lfoBox.addEventListener('change', applyLfo);
  lfoBox.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); applyLfo(); lfoBox.select(); }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const d = e.key === 'ArrowUp' ? 1 : -1;
      lfoBox.value = Math.max(0, Math.min(255, (parseInt(lfoBox.value, 10) || 0) + d));
      applyLfo();
      lfoBox.select();
    }
  });

  document.getElementById('btnSendPattern').addEventListener('click', () => {
    flashBtn('btnSendPattern');
    sendCurrentPattern();
  });

  
  document.getElementById('btnFollow')?.addEventListener('click', () => setFollow(!state.follow));
  document.getElementById('btnSeqWrite').addEventListener('click', () => {
    state.seqWrite = !state.seqWrite;
    const b = document.getElementById('btnSeqWrite');
    b.textContent = 'Seq write: ' + (state.seqWrite ? 'On' : 'Off');
    b.classList.toggle('on', state.seqWrite);
    if (state.seqWrite && state.autoSend) {
      state.autoSend = false;
      const a = document.getElementById('btnAutoSend');
      if (a) { a.textContent = 'Auto Send: Off'; a.classList.remove('on'); }
    }
    setStatus(state.seqWrite ? 'Seq write on — QWERTYHJ toggle bands, Space next' : 'Seq write off');
  });

  document.getElementById('btnAutoSend').addEventListener('click', (e) => {
    if (state.seqWrite && !state.autoSend) {
      setStatus('Seq write is on — Auto Send stays off');
      return;
    }
    state.autoSend = !state.autoSend;
    e.target.textContent = 'Auto Send: ' + (state.autoSend ? 'On' : 'Off');
    e.target.classList.toggle('on', state.autoSend);
    if (state.autoSend) sendCurrentPattern();
  });

  document.getElementById('btnClearAll').addEventListener('click', () => {
    flashBtn('btnClearAll');
    pushUndo();
    state.pattern.bands.forEach(b => b.steps.clear());
    buildGrid();
    persistSession();
    maybeAutoSend();
  });

  document.getElementById('btnInvert').addEventListener('click', () => {
    flashBtn('btnInvert');
    pushUndo();
    state.pattern.bands.forEach(band => {
      const next = new Set();
      for (let s = 1; s <= band.length; s++) {
        if (!band.steps.has(s)) next.add(s);
      }
      band.steps = next;
    });
    buildGrid();
    maybeAutoSend();
  });

  document.getElementById('btnFlip').addEventListener('click', () => {
    flashBtn('btnFlip');
    pushUndo();
    state.pattern.bands.reverse();
    buildGrid();
    maybeAutoSend();
  });

  function selectedBandsList() {
    const b = (state.selectedBands && state.selectedBands.length) ? state.selectedBands.slice().sort((a,c) => a-c) : [0,1,2,3,4,5,6,7];
    return b;
  }
  function selectedStepsList() {
    if (state.selectedSteps && state.selectedSteps.length) return state.selectedSteps.slice().sort((a,c) => a-c);
    let max = 1;
    selectedBandsList().forEach(i => { max = Math.max(max, state.pattern.bands[i].length || 1); });
    const out = [];
    for (let s = 1; s <= max; s++) out.push(s);
    return out;
  }
  function invertSelection() {
    flashBtn('btnInvertSel');
    pushUndo();
    const bands = selectedBandsList();
    const steps = selectedStepsList();
    bands.forEach(i => {
      const band = state.pattern.bands[i];
      steps.forEach(s => {
        if (s < 1 || s > 64) return;
        if (s > band.length) band.length = s;
        if (band.steps.has(s)) band.steps.delete(s);
        else band.steps.add(s);
      });
    });
    buildGrid();
    maybeAutoSend();
  }
  function flipSelection() {
    flashBtn('btnFlipSel');
    pushUndo();
    const bands = selectedBandsList();
    const steps = selectedStepsList();
    const pairs = Math.floor(bands.length / 2);
    for (let p = 0; p < pairs; p++) {
      const a = bands[p];
      const b = bands[bands.length - 1 - p];
      steps.forEach(s => {
        if (s < 1 || s > 64) return;
        const ba = state.pattern.bands[a];
        const bb = state.pattern.bands[b];
        if (s > ba.length) ba.length = s;
        if (s > bb.length) bb.length = s;
        const onA = ba.steps.has(s);
        const onB = bb.steps.has(s);
        if (onB) ba.steps.add(s); else ba.steps.delete(s);
        if (onA) bb.steps.add(s); else bb.steps.delete(s);
      });
    }
    buildGrid();
    maybeAutoSend();
  }
  document.getElementById('btnInvertSel')?.addEventListener('click', invertSelection);
  document.getElementById('btnFlipSel')?.addEventListener('click', flipSelection);

  document.querySelectorAll('[data-len]').forEach(btn => {
    btn.addEventListener('click', () => {
      pushUndo();
      const len = parseInt(btn.dataset.len, 10);
      const targets = state.selectedBands.length ? state.selectedBands : [0];
      targets.forEach(i => { state.pattern.bands[i].length = len; });
      buildGrid();
      persistSession();
      maybeAutoSend();
    });
  });

  let gridZoom = 22;
  function applyGridZoom() {
    const grid = document.getElementById('patternGrid');
    if (grid) grid.style.setProperty('--cell', gridZoom + 'px');
  }
  window._fitGrid = fitVisibleSteps;
  function fitVisibleSteps(n) {
    state.visibleSteps = n;
    buildGrid();
    const wrap = document.querySelector('.grid-wrap');
    const grid = document.getElementById('patternGrid');
    if (!wrap || !grid) return;
    const chrome = 72 + (n * 2) + 16;
    const avail = wrap.clientWidth - chrome;
    gridZoom = Math.max(8, Math.min(40, Math.floor(avail / n)));
    applyGridZoom();
    for (let i = 0; i < 24 && grid.scrollWidth > wrap.clientWidth && gridZoom > 8; i++) {
      gridZoom -= 1;
      applyGridZoom();
    }
    persistSession();
  }
  document.querySelectorAll('[data-fit]').forEach(btn => {
    btn.addEventListener('click', () => fitVisibleSteps(parseInt(btn.dataset.fit, 10)));
  });
  document.getElementById('btnZoomOut').addEventListener('click', () => {
    gridZoom = Math.max(8, gridZoom - 2);
    applyGridZoom();
  });
  document.getElementById('btnZoomIn').addEventListener('click', () => {
    gridZoom = Math.min(40, gridZoom + 2);
    applyGridZoom();
  });
  window.addEventListener('resize', () => fitVisibleSteps(state.visibleSteps));
  setTimeout(() => fitVisibleSteps(state.visibleSteps), 50);

  document.getElementById('btnUndo').addEventListener('click', () => { flashBtn('btnUndo'); undo(); });
  document.getElementById('btnRedo').addEventListener('click', () => { flashBtn('btnRedo'); redo(); });
  document.getElementById('btnCopyBand').addEventListener('click', () => {
    flashBtn('btnCopyBand');
    const src = state.selectedBands.length ? state.selectedBands.slice().sort((a,b) => a-b) : [0];
    const stepSel = (state.selectedSteps && state.selectedSteps.length)
      ? state.selectedSteps.slice().sort((a,b) => a-b)
      : null;
    if (stepSel) {
      const origin = stepSel[0];
      state.bandClipboard = {
        kind: 'rect',
        origin: origin,
        steps: stepSel,
        rows: src.map(i => ({
          band: i,
          on: stepSel.filter(s => state.pattern.bands[i].steps.has(s)).map(s => s - origin)
        }))
      };
      setStatus('Copied ' + src.length + ' band(s) × steps ' + stepSel[0] + '–' + stepSel[stepSel.length - 1]);
    } else {
      state.bandClipboard = {
        kind: 'bands',
        rows: src.map(i => ({
          length: state.pattern.bands[i].length,
          steps: Array.from(state.pattern.bands[i].steps)
        }))
      };
      setStatus('Copied whole band(s) ' + src.map(i => i + 1).join(', '));
    }
  });
  document.getElementById('btnPasteBand').addEventListener('click', () => {
    const clip = state.bandClipboard;
    if (!clip || (clip.kind === 'bands' && !clip.rows) || (clip.kind === 'rect' && !clip.rows) || (Array.isArray(clip) && !clip.length)) {
      setStatus('Nothing copied');
      return;
    }
    flashBtn('btnPasteBand');
    pushUndo();
    const dest = state.selectedBands.length ? state.selectedBands.slice().sort((a,b) => a-b) : [0];
    if (clip.kind === 'rect') {
      const destOrigin = (state.selectedSteps && state.selectedSteps.length)
        ? Math.min.apply(null, state.selectedSteps)
        : (state.focusedStep || clip.origin || 1);
      dest.forEach((bandIndex, n) => {
        const row = clip.rows[n % clip.rows.length];
        const band = state.pattern.bands[bandIndex];
        row.on.forEach(rel => {
          const s = destOrigin + rel;
          if (s < 1 || s > 64) return;
          if (s > band.length) band.length = s;
          band.steps.add(s);
        });
      });
      setStatus('Pasted phrase at step ' + destOrigin + ' on band(s) ' + dest.map(i => i + 1).join(', '));
    } else {
      const rows = clip.rows || clip;
      dest.forEach((bandIndex, n) => {
        const src = rows[n % rows.length];
        state.pattern.bands[bandIndex] = {
          length: src.length,
          steps: new Set(src.steps)
        };
      });
      setStatus('Pasted whole band(s) onto ' + dest.map(i => i + 1).join(', '));
    }
    buildGrid();
    persistSession();
    maybeAutoSend();
  });
  document.getElementById('btnSelectAllBands').addEventListener('click', () => {
    flashBtn('btnSelectAllBands');
    if (state.selectedBands && state.selectedBands.length === 8) {
      const b = state.lastSoloBand ?? state.focusedBand ?? 0;
      state.selectedBands = [b];
      state.focusedBand = b;
      state.bandAnchor = b;
      setStatus('Bands: ' + (b + 1));
    } else {
      if (state.selectedBands && state.selectedBands.length === 1) state.lastSoloBand = state.selectedBands[0];
      else state.lastSoloBand = state.focusedBand ?? 0;
      state.selectedBands = [0,1,2,3,4,5,6,7];
      setStatus('All bands');
    }
    buildGrid();
  });
  document.getElementById('btnClearBandSel').addEventListener('click', () => {
    collapseSelection();
    buildGrid();
    setStatus('Selection collapsed to caret');
  });

        
  function selectedBandIdx() {
    if (state.selectedBands && state.selectedBands.length) return state.selectedBands.slice();
    return [state.focusedBand ?? 0];
  }
  function loadRowLib() {
    try { return JSON.parse(localStorage.getItem('murf-rows') || '{}'); } catch (e) { return {}; }
  }
  function writeRowLib(obj) {
    localStorage.setItem('murf-rows', JSON.stringify(obj));
  }
  window._refreshRowSelect = refreshRowSelect;
  function refreshRowSelect() {
    const sel = document.getElementById('rowLibrary');
    if (!sel) return;
    const keep = sel.value;
    const lib = loadRowLib();
    const names = Object.keys(lib).sort();
    sel.innerHTML = '<option value="">— rows —</option>';
    names.forEach(n => {
      const o = document.createElement('option');
      o.value = n; o.textContent = n;
      sel.appendChild(o);
    });
    if (keep && lib[keep]) sel.value = keep;
  }
  function applyRowTools(kind) {
    pushUndo();
    const targets = selectedBandIdx();
    targets.forEach(i => {
      const band = state.pattern.bands[i];
      if (!band) return;
      if (kind === 'clear') {
        band.steps = new Set();
      } else if (kind === 'init') {
        band.length = 1;
        band.steps = new Set();
      } else if (kind === 'rlen' || kind === 'rboth') {
        band.length = 1 + Math.floor(Math.random() * 64);
        if (kind === 'rlen') {
          band.steps = new Set([...band.steps].filter(s => s <= band.length));
        }
      }
      if (kind === 'rsteps' || kind === 'rboth') {
        const next = new Set();
        for (let s = 1; s <= band.length; s++) if (Math.random() < 0.5) next.add(s);
        band.steps = next;
      }
    });
    persistSession();
    maybeAutoSend();
    renderGridCells();
    buildBandMeta();
  }
  document.getElementById('btnClearSteps').addEventListener('click', () => { flashBtn('btnClearSteps'); applyRowTools('clear'); setStatus('Cleared steps'); });
  document.getElementById('btnInitBands').addEventListener('click', () => { flashBtn('btnInitBands'); applyRowTools('init'); setStatus('Init row(s)'); });
  document.getElementById('btnRandSteps').addEventListener('click', () => { flashBtn('btnRandSteps'); applyRowTools('rsteps'); setStatus('Random steps'); });
  document.getElementById('btnRandLen').addEventListener('click', () => { flashBtn('btnRandLen'); applyRowTools('rlen'); setStatus('Random length'); });
  document.getElementById('btnRandBoth').addEventListener('click', () => { flashBtn('btnRandBoth'); applyRowTools('rboth'); setStatus('Random length + steps'); });
  document.getElementById('btnSaveRow').addEventListener('click', () => {
    flashBtn('btnSaveRow');
    const i = state.focusedBand ?? 0;
    const band = state.pattern.bands[i];
    openNameModal('row-' + (i + 1), (name) => {
      const lib = loadRowLib();
      lib[name] = { length: band.length, steps: [...band.steps].sort((a,b)=>a-b) };
      writeRowLib(lib);
      refreshRowSelect();
      document.getElementById('rowLibrary').value = name;
      setStatus('Saved row ' + (i + 1) + ' as ' + name);
    });
  });
  document.getElementById('btnLoadRow').addEventListener('click', () => {
    flashBtn('btnLoadRow');
    const name = document.getElementById('rowLibrary').value;
    const item = name && loadRowLib()[name];
    if (!item) { setStatus('Pick a saved row'); return; }
    pushUndo();
    selectedBandIdx().forEach(i => {
      state.pattern.bands[i].length = item.length;
      state.pattern.bands[i].steps = new Set(item.steps || []);
    });
    persistSession();
    maybeAutoSend();
    renderGridCells();
    buildBandMeta();
    setStatus('Loaded row onto band(s): ' + name);
  });
  document.getElementById('btnDeleteRow').addEventListener('click', () => {
    flashBtn('btnDeleteRow');
    const name = document.getElementById('rowLibrary').value;
    if (!name) { setStatus('Pick a saved row'); return; }
    openConfirm('Delete saved row “' + name + '”?', () => {
      const lib = loadRowLib();
      delete lib[name];
      writeRowLib(lib);
      refreshRowSelect();
      setStatus('Deleted row ' + name);
    });
  });
  refreshRowSelect();

  document.getElementById('btnInitPattern').addEventListener('click', () => {
    flashBtn('btnInitPattern');
    pushUndo();
    state.pattern.lfo = 0;
    state.pattern.bands = Array.from({ length: 8 }, () => ({ length: 1, steps: new Set() }));
    const lfoEl = document.getElementById('patternLfo');
    if (lfoEl) lfoEl.value = 0;
    persistSession();
    buildGrid();
    setStatus('Init pattern (empty)');
  });
  document.getElementById('btnCopyPattern').addEventListener('click', () => {
    state.clipboard = {
      lfo: state.pattern.lfo,
      bands: state.pattern.bands.map(b => ({
        length: b.length,
        steps: Array.from(b.steps)
      }))
    };
    setStatus('Pattern copied');
  });

  document.getElementById('btnPastePattern').addEventListener('click', () => {
    if (!state.clipboard) {
      setStatus('Clipboard empty');
      return;
    }
    state.pattern.lfo = state.clipboard.lfo;
    document.getElementById('patternLfo').value = state.pattern.lfo;
    state.pattern.bands = state.clipboard.bands.map(b => ({
      length: b.length,
      steps: new Set(b.steps)
    }));
    buildGrid();
    maybeAutoSend();
    setStatus('Pattern pasted');
  });

  document.getElementById('btnExportSyx').addEventListener('click', () => {
    try {
      const syx = buildPatternSysex();
      const blob = new Blob([syx], { type: 'application/octet-stream' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'murf-pattern-' + state.pattern.slot + '.syx';
      a.click();
      URL.revokeObjectURL(a.href);
      setStatus('Exported .syx');
    } catch (e) {
      setStatus('Export error: ' + e.message);
    }
  });

  async function ingestSyxFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    let lastOk = 0;
    for (const file of files) {
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let start = -1;
      for (let i = 0; i < bytes.length - 5; i++) {
        if (bytes[i] === 0xF0 && bytes[i + 1] === 0x04 && bytes[i + 2] === 0x0A && bytes[i + 3] === 0x05) {
          start = i; break;
        }
      }
      if (start < 0) { setStatus('No MuRF pattern SysEx found in ' + file.name); continue; }
      let end = start + 4;
      while (end < bytes.length && bytes[end] !== 0xF7) end++;
      if (bytes[end] !== 0xF7) { setStatus('Incomplete SysEx in ' + file.name); continue; }
      const payloadBytes = bytes.slice(start + 4, end);
      if (payloadBytes.length !== 262) {
        setStatus('Unexpected payload length in ' + file.name + ': ' + payloadBytes.length);
        continue;
      }
      const payload = String.fromCharCode(...payloadBytes);
      const slot = parseInt(payload.slice(4, 6), 16) || 0;
      const frame = bytes.slice(start, end + 1);
      const name = file.name.replace(/\.(syx|txt)$/i, '') || ('pattern-' + slot);
      saveLibraryDump(name, frame, slot);
      lastOk++;
    }
    refreshLibrarySelect();
    setStatus(lastOk ? ('Imported ' + lastOk + ' pattern(s) into library') : 'Import failed');
  }
  const filesBox = document.querySelector('.tgroup.files');
  if (filesBox) {
    filesBox.addEventListener('dragover', (e) => { e.preventDefault(); filesBox.classList.add('pressed'); });
    filesBox.addEventListener('dragleave', () => filesBox.classList.remove('pressed'));
    filesBox.addEventListener('drop', async (e) => {
      e.preventDefault();
      filesBox.classList.remove('pressed');
      await ingestSyxFiles(e.dataTransfer && e.dataTransfer.files);
    });
  }

  function parseSyxHex(text) {
    const hex = String(text || '').replace(/[^0-9a-fA-F]/g, '');
    if (hex.length < 12 || hex.length % 2) return [];
    const bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
    const out = [];
    let i = 0;
    while (i < bytes.length) {
      if (bytes[i] !== 0xF0) { i++; continue; }
      let j = i + 1;
      while (j < bytes.length && bytes[j] !== 0xF7) j++;
      if (j < bytes.length) { out.push(bytes.slice(i, j + 1)); i = j + 1; }
      else break;
    }
    return out;
  }
  function importSyxFrames(frames, label) {
    let lastOk = 0;
    frames.forEach((frame, n) => {
      if (frame.length < 6 || frame[1] !== 0x04 || frame[2] !== 0x0A || frame[3] !== 0x05) return;
      if (frame.length !== 267) { setStatus('Unexpected SysEx length ' + frame.length); return; }
      const payload = String.fromCharCode(...frame.slice(4, -1));
      const slot = parseInt(payload.slice(4, 6), 16) || 0;
      const name = (label || 'pasted') + (frames.length > 1 ? ('-' + (n + 1)) : '');
      saveLibraryDump(name.replace(/-+$/, '') || ('pattern-' + slot), frame, slot);
      lastOk++;
    });
    refreshLibrarySelect();
    setStatus(lastOk ? ('Imported ' + lastOk + ' pattern(s) into library') : 'Import failed');
    return lastOk;
  }
  document.getElementById('btnPasteSyx')?.addEventListener('click', () => {
    flashBtn('btnPasteSyx');
    const modal = document.getElementById('pasteModal');
    const ta = document.getElementById('pasteSyxText');
    ta.value = '';
    modal.classList.add('show');
    setTimeout(() => ta.focus(), 30);
  });
  document.getElementById('pasteSyxCancel')?.addEventListener('click', () => {
    document.getElementById('pasteModal').classList.remove('show');
  });
  document.getElementById('pasteSyxOk')?.addEventListener('click', () => {
    const frames = parseSyxHex(document.getElementById('pasteSyxText').value);
    document.getElementById('pasteModal').classList.remove('show');
    importSyxFrames(frames, 'pasted');
  });
  document.getElementById('btnImportSyx')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === 'Return' || e.key === ' ') {
      document.getElementById('btnImportSyx').classList.add('pressed');
      setTimeout(() => document.getElementById('btnImportSyx').classList.remove('pressed'), 220);
    }
  });
  document.getElementById('importSyx').addEventListener('change', async (e) => {
    document.getElementById('btnImportSyx')?.classList.add('pressed');
    setTimeout(() => document.getElementById('btnImportSyx')?.classList.remove('pressed'), 220);
    await ingestSyxFiles(e.target.files);
    e.target.value = '';
    return;

    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    let lastOk = 0;
    for (const file of files) {
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);
    // Very basic import: look for F0 04 0A 05 ... F7
    let start = -1;
    for (let i = 0; i < bytes.length - 5; i++) {
      if (bytes[i] === 0xF0 && bytes[i + 1] === 0x04 && bytes[i + 2] === 0x0A && bytes[i + 3] === 0x05) {
        start = i;
        break;
      }
    }
    if (start < 0) {
      setStatus('No MuRF pattern SysEx found in ' + file.name);
      continue;
    }
    let end = start + 4;
    while (end < bytes.length && bytes[end] !== 0xF7) end++;
    if (bytes[end] !== 0xF7) {
      setStatus('Incomplete SysEx in ' + file.name);
      continue;
    }
    const payloadBytes = bytes.slice(start + 4, end);
    if (payloadBytes.length !== 262) {
      setStatus('Unexpected payload length in ' + file.name + ': ' + payloadBytes.length);
      continue;
    }
    const payload = String.fromCharCode(...payloadBytes);
    const slotHex = payload.slice(4, 6);
    const slot = parseInt(slotHex, 16) || 0;
    const frame = bytes.slice(start, end + 1);
    const name = file.name.replace(/\.(syx|txt)$/i, '') || ('pattern-' + slot);
    saveLibraryDump(name, frame, slot);
    lastOk++;
    }
    refreshLibrarySelect();
    setStatus(lastOk ? ('Imported ' + lastOk + ' pattern(s) into library') : 'Import failed');
    e.target.value = '';
  });
}
