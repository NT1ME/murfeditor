// Playlist, chains, clip rows and SysEx dump queue.
// (Classic script: shares one global scope with the other js/*.js files; load order is in index.html.)

const PLAYLIST_KEY = 'murf-playlist-library';
const LEGAL_SLOTS = [2,3,4,5,6,7,8,9,10,11,12,14,15,16,17,18,19,20,21,22,23,24];
function emptyPlRow(_unused, i) {
  const slot = (typeof i === 'number' && typeof chainSlotForRow === 'function') ? chainSlotForRow(i) : 12;
  return { type: 'pattern', patternName: '', slot: slot, bars: 4 };
}
function emptyClipRow() {
  return { name: '', bars: 4 };
}
function ensurePlRows() {
  const p = state.playlist;
  if (!p.rows || !p.rows.length) p.rows = Array.from({ length: 22 }, emptyPlRow);
  while (p.rows.length < 22) p.rows.push(emptyPlRow(undefined, p.rows.length));
  if (!p.clipRows) p.clipRows = [];
  while (p.clipRows.length < 22) p.clipRows.push(emptyClipRow());
  if (p.clipCount == null) p.clipCount = 0;
}
function loadListLibrary() {
  try { return JSON.parse(localStorage.getItem(PLAYLIST_KEY) || '{}'); } catch (_) { return {}; }
}
function writeListLibrary(lib) {
  localStorage.setItem(PLAYLIST_KEY, JSON.stringify(lib));
}
function longestFromHex(hex) {
  try {
    const bytes = hexToBytes(hex);
    let payload = '';
    for (let i = 4; i < bytes.length - 1; i++) payload += String.fromCharCode(bytes[i]);
    let max = 1;
    for (let i = 0; i < 8; i++) {
      const field = payload.slice(6 + i * 32, 6 + (i + 1) * 32);
      if (field.length < 30) continue;
      const len = parseInt(field.slice(28, 30), 16) || 1;
      if (len > max) max = len;
    }
    return max;
  } catch (_) { return 16; }
}
function sysexForName(name, slot) {
  const item = loadLibrary()[name];
  if (!item || !item.hex) return null;
  const bytes = new Uint8Array(hexToBytes(item.hex));
  if (bytes.length >= 10 && bytes[0] === 0xF0) {
    const nn = Number(slot).toString(16).toUpperCase().padStart(2, '0');
    bytes[8] = nn.charCodeAt(0);
    bytes[9] = nn.charCodeAt(1);
  }
  return bytes;
}
function dumpNameToSlot(name, slot) {
  const bytes = sysexForName(name, slot);
  if (!bytes) { setStatus('No pattern: ' + name); return false; }
  sendSysex(bytes);
  return true;
}
function dumpBlankToSlot(slot) {
  const nn = Number(slot).toString(16).toUpperCase().padStart(2, '0');
  let payload = '0081' + nn;
  const lfoHex = '00';
  for (let i = 0; i < 8; i++) {
    payload += '0'.repeat(28) + '08' + lfoHex;
  }
  const msg = [0xF0, 0x04, 0x0A, 0x05];
  for (let i = 0; i < payload.length; i++) msg.push(payload.charCodeAt(i));
  msg.push(0xF7);
  sendSysex(new Uint8Array(msg));
  return true;
}
function blankDumpBytes(slot) {
  const nn = Number(slot).toString(16).toUpperCase().padStart(2, '0');
  let payload = '0081' + nn;
  const lfoHex = '00';
  for (let i = 0; i < 8; i++) payload += '0'.repeat(28) + '08' + lfoHex;
  const msg = [0xF0, 0x04, 0x0A, 0x05];
  for (let i = 0; i < payload.length; i++) msg.push(payload.charCodeAt(i));
  msg.push(0xF7);
  return new Uint8Array(msg);
}
// 200ms is a proven floor, not a guess: a 267-byte dump physically takes
// ~85ms to transmit at MIDI's fixed 31250 baud, and an 80ms gap once
// corrupted a chained dump outright (the next dump's F0 landed before
// the previous one's F7 finished going out), wedging the device until
// a physical bypass. 250ms keeps clear margin above that floor while
// cutting Set Chain's total dump time well below the 1000ms this had
// been bumped to as an earlier, unconfirmed diagnostic.
const DUMP_GAP_MS = 250;
let dumpQueueBusy = false;
function sendSysexSpaced(list, afterFn) {
  const jobs = (list || []).filter(Boolean);
  if (!jobs.length) { if (afterFn) afterFn(); return; }
  dumpQueueBusy = true;
  let i = 0;
  const step = () => {
    if (i < jobs.length) {
      sendSysex(jobs[i++]);
      setTimeout(step, DUMP_GAP_MS);
      return;
    }
    setTimeout(() => {
      dumpQueueBusy = false;
      if (afterFn) afterFn();
    }, DUMP_GAP_MS);
  };
  step();
}
function isTrigSustainNote(n) {
  n = n | 0;
  return (n >= 48 && n <= 60) || (n >= 72 && n <= 84);
}
function pcToSlot(slot, timestamp) {
  sendPC((slot | 0) - 1, timestamp);
}
function formatMusical(ticks) {
  const bars = Math.floor(ticks / 96);
  let rem = ticks % 96;
  const beats = Math.floor(rem / 24);
  rem %= 24;
  const six = Math.floor(rem / 6);
  const extra = rem % 6;
  const bits = [];
  bits.push(bars + (bars === 1 ? ' bar' : ' bars'));
  if (beats) bits.push(beats + (beats === 1 ? ' beat' : ' beats'));
  if (six) bits.push(six + ' 16th');
  if (extra) bits.push(extra + ' tick');
  return bits.join(' + ');
}
function rowCycleInfo(row) {
  if (!row || row.type === 'rest') {
    return { ticks: 0, text: 'blank pattern', flag: ((row && row.bars) || 4) + ' bars', clean: true };
  }
  if (row.type === 'eqbass') {
    return { ticks: 0, text: 'EQ Bass · slot 1', flag: (row.bars || 4) + ' bars', clean: true };
  }
  if (row.type === 'eqmids') {
    return { ticks: 0, text: 'EQ Mids · slot 13', flag: (row.bars || 4) + ' bars', clean: true };
  }
  if (!row.patternName) {
    return { ticks: 0, text: 'pick a pattern', flag: '', clean: true };
  }
  const item = loadLibrary()[row.patternName];
  const longest = item ? longestFromHex(item.hex) : 16;
  const tps = ticksPerStep();
  const cyc = Math.max(1, longest * tps);
  const want = Math.max(1, row.bars | 0) * 96;
  const clean = want % cyc === 0;
  const cycles = want / cyc;
  let flag;
  if (clean) flag = Math.round(cycles) + ' clean cycle' + (Math.round(cycles) === 1 ? '' : 's');
  else {
    const cutStep = Math.floor((want % cyc) / tps) + 1;
    flag = 'cuts at step ' + cutStep;
  }
  return { ticks: cyc, text: '1 cycle = ' + formatMusical(cyc), flag: flag, clean: clean, longest: longest };
}
function chainTotalBars() {
  const p = state.playlist;
  let n = 0;
  for (let i = 0; i < p.rowCount; i++) n += Math.max(1, (p.rows[i] && p.rows[i].bars) || 4);
  return n;
}
function chainTotalTicks() { return chainTotalBars() * 96; }
function clipListTotalBars() {
  const p = state.playlist;
  let n = 0;
  const count = p.clipCount || 0;
  for (let i = 0; i < count; i++) n += Math.max(1, (p.clipRows[i] && p.clipRows[i].bars) || 4);
  return n;
}
function clipListTotalTicks() { return clipListTotalBars() * 96; }
function rowAtLocalTick(rows, count, t, barsKey) {
  let acc = 0;
  let idx = Math.max(0, count - 1);
  for (let i = 0; i < count; i++) {
    const len = Math.max(1, (rows[i] && rows[i][barsKey]) || 4) * 96;
    if (t < acc + len) return { i: i, start: acc, row: rows[i], len: len };
    acc += len;
    idx = i;
  }
  return { i: idx, start: acc, row: rows[idx], len: 96 };
}
function rowStartTick(idx) {
  const p = state.playlist;
  let t = 0;
  for (let i = 0; i < idx && i < p.rowCount; i++) t += Math.max(1, p.rows[i].bars || 4) * 96;
  return t;
}
function fillSlotSelect(sel, value) {
  if (!sel) return;
  const cur = String(value || sel.value || 12);
  sel.innerHTML = '';
  LEGAL_SLOTS.forEach(s => {
    const o = document.createElement('option');
    o.value = s;
    o.textContent = s + (s <= 12 ? ' Bass' : ' Mids');
    sel.appendChild(o);
  });
  sel.value = LEGAL_SLOTS.includes(+cur) ? cur : '12';
}
function refreshPlaylistMenus() {
  if (typeof renderPlaylist === 'function') renderPlaylist();
  if (typeof refreshPlListSelect === 'function') refreshPlListSelect();
}
function fillPatternSelect(sel, value) {
  if (!sel) return;
  const lib = loadLibrary();
  const names = Object.keys(lib).sort((a, b) => a.localeCompare(b));
  sel.innerHTML = '<option value="">— pattern —</option>';
  names.forEach(n => {
    const o = document.createElement('option');
    o.value = n;
    o.textContent = n;
    sel.appendChild(o);
  });
  if (value && lib[value]) sel.value = value;
}
function chainSlotForRow(i) {
  return LEGAL_SLOTS[i] || LEGAL_SLOTS[LEGAL_SLOTS.length - 1];
}
function usedDumpSlots(except) {
  const p = state.playlist;
  const used = new Set();
  for (let i = 0; i < p.rowCount; i++) {
    if (i === except) continue;
    const r = p.rows[i];
    if (r && r.type === 'pattern' && r.slot) used.add(+r.slot);
  }
  return used;
}
function fillClipNameSelect(sel, value) {
  if (!sel) return;
  const clips = (state.clock && state.clock.clips) || {};
  sel.innerHTML = '<option value="">— clip —</option>';
  Object.keys(clips).sort().forEach(n => {
    const o = document.createElement('option');
    o.value = n;
    o.textContent = n;
    sel.appendChild(o);
  });
  if (value && clips[value]) sel.value = value;
}
function renderClipRows() {
  ensurePlRows();
  const p = state.playlist;
  const box = document.getElementById('plClipRows');
  if (!box) return;
  box.innerHTML = '';
  const count = p.clipCount || 0;
  for (let i = 0; i < count; i++) {
    const row = p.clipRows[i] || emptyClipRow();
    const div = document.createElement('div');
    div.className = 'pl-row' + (p.clipRunning && p.clipIndex === i ? ' clip-now' : '');
    const cf = clipFlag(row);
    div.innerHTML =
      '<span class="pl-idx">C' + (i + 1) + '</span>' +
      '<div class="pl-clip">' +
        '<select data-cl="name" data-i="' + i + '"></select>' +
        '<input data-cl="bars" data-i="' + i + '" type="number" min="1" max="256" value="' + (row.bars || 4) + '" title="Clip bars">' +
        '<span class="pl-flag ' + cf.cls + '">' + cf.text + '</span>' +
      '</div>';
    box.appendChild(div);
    fillClipNameSelect(div.querySelector('[data-cl="name"]'), row.name);
  }
}
function clipRowAtTick(t) {
  const p = state.playlist;
  let acc = 0;
  for (let i = 0; i < (p.clipCount || 0); i++) {
    const len = Math.max(1, (p.clipRows[i] && p.clipRows[i].bars) || 4) * 96;
    if (t < acc + len) return { i: i, start: acc, row: p.clipRows[i] };
    acc += len;
  }
  return null;
}
// How long one pass of a clip lasts when a clip row repeats it to fill
// the row. A fixed-length take is exactly its bars. A free-length take
// is rounded up to whole bars with its last event strictly inside, so
// a final note-off at the very end of the take still fires on every
// pass instead of landing on the next pass's tick 0.
function clipLoopTicks(clip) {
  if (!clip) return 0;
  if (clip.bars && clip.bars > 0) return clip.bars * 96;
  let maxT = 0;
  (clip.events || []).forEach(ev => { if (ev.t > maxT) maxT = ev.t; });
  return Math.max(1, Math.ceil((maxT + 1) / 96)) * 96;
}
// A pass cut off by the end of its row (or by Stop) can leave a clip's
// note-on without its note-off, so those are released explicitly.
function releaseClipHeld() {
  const p = state.playlist;
  (p.clipHeld || []).forEach(n => { sendNoteOff(n); lightPerfNote(n, false); });
  p.clipHeld = [];
}
function firePlaylistClips() {
  const p = state.playlist;
  if (!p.clipRunning || !p.clipCount) return;
  const t = p.clipTick || 0;
  const hit = clipRowAtTick(t);
  const rowNow = hit ? hit.i : -1;
  if (p.clipFiredRow !== rowNow) { releaseClipHeld(); p.clipFiredRow = rowNow; }
  if (!hit || !hit.row || !hit.row.name) return;
  const clip = state.clock.clips && state.clock.clips[hit.row.name];
  if (!clip || !clip.events) return;
  const len = clipLoopTicks(clip);
  const local = (t - hit.start) % len;
  p.clipHeld = p.clipHeld || [];
  clip.events.forEach(ev => {
    if (ev.t % len !== local) return;
    if (ev.kind === 'on' && isTrigSustainNote(ev.note)) p.needStartAfterTs = true;
    if (ev.kind === 'on' && !p.clipHeld.includes(ev.note)) p.clipHeld.push(ev.note);
    if (ev.kind === 'off') p.clipHeld = p.clipHeld.filter(n => n !== ev.note);
    playClipEvent(ev);
  });
}
function clipFlag(row) {
  if (!row || !row.name) return { text: 'empty · ' + ((row && row.bars) || 4) + ' bars', cls: '' };
  const clip = state.clock.clips && state.clock.clips[row.name];
  const want = Math.max(1, row.bars || 4) * 96;
  const have = clip ? clipLoopTicks(clip) : 0;
  if (!have) return { text: row.name + ' · ' + row.bars + ' bars', cls: '' };
  const clean = have && want % have === 0;
  const text = clean
    ? (want / have) + ' clean pass' + (want / have === 1 ? '' : 'es')
    : 'clip ' + (have / 96).toFixed(2) + ' bars in a ' + row.bars + ' bar row';
  return { text: text, cls: clean ? 'clean' : 'cut' };
}
function renderPlaylist() {
  ensurePlRows();
  const p = state.playlist;
  const box = document.getElementById('plPatRows');
  if (!box) return;
  box.innerHTML = '';
  for (let i = 0; i < p.rowCount; i++) {
    const row = p.rows[i] || emptyPlRow(undefined, i);
    const div = document.createElement('div');
    div.className = 'pl-row'
      + (p.selectedRow === i ? ' selected' : '')
      + (p.running && p.rowIndex === i ? ' now' : '');
    const info = rowCycleInfo(row);
    const slotDisabled = p.mode === 'chain' || row.type !== 'pattern';
    let slotVal = row.slot;
    if (row.type === 'eqbass') slotVal = 1;
    else if (row.type === 'eqmids') slotVal = 13;
    else if (p.mode === 'chain') slotVal = chainSlotForRow(i);
    const hidePat = row.type !== 'pattern';
    div.innerHTML =
      '<span class="pl-idx">' + (i + 1) + '</span>' +
      '<div class="pl-pat">' +
        '<select data-pl="type" data-i="' + i + '"><option value="pattern">Pattern</option><option value="rest">Rest (blank)</option><option value="eqbass">EQ Bass</option><option value="eqmids">EQ Mids</option></select>' +
        '<select data-pl="pat" data-i="' + i + '"' + (hidePat ? ' disabled' : '') + '></select>' +
        '<input data-pl="bars" data-i="' + i + '" type="number" min="1" max="256" value="' + (row.bars || 4) + '" title="Pattern bars">' +
        '<select data-pl="slot" data-i="' + i + '"' + (slotDisabled ? ' disabled' : '') + '></select>' +
        '<span class="pl-flag ' + (info.clean ? 'clean' : 'cut') + '">' + info.text + (info.flag ? ' · ' + info.flag : '') + '</span>' +
      '</div>';
    box.appendChild(div);
    div.querySelector('.pl-idx').addEventListener('click', (ev) => {
      ev.stopPropagation();
      state.playlist.selectedRow = i;
      document.querySelectorAll('#plPatRows .pl-row').forEach((r, n) => r.classList.toggle('selected', n === i));
    });
    const typeSel = div.querySelector('[data-pl="type"]');
    typeSel.value = row.type || 'pattern';
    fillPatternSelect(div.querySelector('[data-pl="pat"]'), row.patternName);
    const slotSel = div.querySelector('[data-pl="slot"]');
    if (row.type === 'eqbass' || row.type === 'eqmids') {
      slotSel.innerHTML = '';
      const o = document.createElement('option');
      o.value = slotVal;
      o.textContent = String(slotVal);
      slotSel.appendChild(o);
      slotSel.value = String(slotVal);
    } else {
      fillSlotSelect(slotSel, slotVal);
      if (p.mode === 'dump') {
        const taken = usedDumpSlots(i);
        Array.from(slotSel.options).forEach(opt => {
          if (taken.has(+opt.value) && +opt.value !== +row.slot) opt.disabled = true;
        });
      }
    }
  }
  renderClipRows();
  const rc = document.getElementById('plRowCount');
  if (rc) rc.value = String(p.rowCount);
  const cc = document.getElementById('plClipCount');
  if (cc) cc.value = String(p.clipCount || 0);
  updateChainChrome();
}
function updateChainChrome() {
  const p = state.playlist;
  document.getElementById('btnPlDump')?.classList.toggle('on', p.mode === 'dump');
  document.getElementById('btnPlChain')?.classList.toggle('on', p.mode === 'chain');
  document.getElementById('btnSetChain')?.classList.toggle('on', p.setChain);
  document.getElementById('btnPlLoop')?.classList.toggle('on', p.playMode === 'loop');
  document.getElementById('btnPlOnce')?.classList.toggle('on', p.playMode === 'once');
  document.getElementById('btnPlHalt')?.classList.toggle('on', p.playMode === 'halt');
  document.getElementById('btnClLoop')?.classList.toggle('on', (p.clipPlayMode || 'loop') === 'loop');
  document.getElementById('btnClOnce')?.classList.toggle('on', p.clipPlayMode === 'once');
  document.getElementById('btnClHalt')?.classList.toggle('on', p.clipPlayMode === 'halt');
  const arm = document.getElementById('btnClArmed');
  if (arm) {
    arm.classList.toggle('on', p.clipArmed !== false);
    arm.textContent = p.clipArmed === false ? 'Bypass' : 'On';
  }
  if (p.clipArmed === false) {
    const cr = document.getElementById('clNowRead');
    if (cr) cr.textContent = 'clips bypassed';
  }
  document.getElementById('btnSetChain').disabled = p.mode !== 'chain';
  document.getElementById('btnPlSendAll').disabled = p.mode !== 'dump';
  document.getElementById('btnPlSendRow').disabled = p.mode !== 'dump';
  const tot = chainTotalBars();
  const ctot = clipListTotalBars();
  const read = document.getElementById('chainProgressRead');
  const bar = document.getElementById('chainProgressBar');
  const cread = document.getElementById('clipListProgressRead');
  const cbar = document.getElementById('clipListProgressBar');
  const now = document.getElementById('plNowRead');
  const cnow = document.getElementById('clNowRead');
  if (!p.running) {
    if (read) read.textContent = 'patterns ' + tot + ' bars';
    if (bar) bar.style.width = '0%';
    if (now) now.textContent = p.setChain ? 'chain set — press Play' : 'patterns idle · ' + tot + ' bars';
  }
  if (p.clipArmed === false) {
    if (cread) cread.textContent = 'clips bypassed';
    if (cbar) cbar.style.width = '0%';
    if (cnow) cnow.textContent = 'clips bypassed';
  } else if (!p.clipRunning) {
    if (cread) cread.textContent = 'clips ' + ctot + ' bars';
    if (cbar) cbar.style.width = '0%';
    if (cnow) cnow.textContent = 'clips idle · ' + ctot + ' bars';
  }
}
function playlistOnTick() {
  const p = state.playlist;
  if (!p.running && !p.clipRunning) return;
  if (p.running) p.patternTick = (p.patternTick || 0) + 1;
  if (p.clipRunning) p.clipTick = (p.clipTick || 0) + 1;
  firePlaylistClips();

  const pTotal = chainTotalTicks();
  const cTotal = clipListTotalTicks();
  if (p.running && p.rowCount) {
    const hit = rowAtLocalTick(p.rows, p.rowCount, p.patternTick, 'bars');
    const rowBars = Math.max(1, (hit.row && hit.row.bars) || 4);
    const rowTick = p.patternTick - hit.start;
    const barInRow = Math.floor(rowTick / 96) + 1;
    const barInList = Math.floor(p.patternTick / 96) + 1;
    const now = document.getElementById('plNowRead');
    const read = document.getElementById('chainProgressRead');
    const barEl = document.getElementById('chainProgressBar');
    if (now) now.textContent = 'pattern row ' + (hit.i + 1) + ' · bar ' + barInRow + ' of ' + rowBars + ' · list bar ' + barInList + ' of ' + chainTotalBars();
    if (read) read.textContent = barInList + ' / ' + chainTotalBars() + ' bars';
    if (barEl) barEl.style.width = (pTotal ? Math.min(100, (p.patternTick / pTotal) * 100) : 0) + '%';
    document.querySelectorAll('#plPatRows .pl-row').forEach((r, n) => r.classList.toggle('now', n === hit.i));
    if (hit.i !== p.rowIndex) {
      p.rowIndex = hit.i;
      p.preloaded = false;
      // Send this row-advance PC with a precise scheduled timestamp
      // instead of firing it immediately from inside the tick loop -
      // the same treatment sendClockAt() already gives clock ticks
      // (0xF8), which the browser's Web MIDI backend can realize far
      // more precisely than a bare, untimed send from JS. Without a
      // timestamp, this PC's actual send moment was at the mercy of
      // whatever JS-thread jitter was happening when the loop noticed
      // the row boundary - occasionally enough to land a step early or
      // late, which is what the sparse "Metronome" pattern testing
      // surfaced. pcOffsetMs shifts that target time earlier by a real
      // number of milliseconds (not tick-quantized like the previous
      // approach), to compensate for the MuRF's own small delay
      // between receiving a Program Change and audibly starting the
      // new pattern. A timestamp already in the past (typical, since
      // we're detecting a boundary that's already due) just sends as
      // soon as possible per the Web MIDI spec - no different from
      // before in that case, but a batch of ticks caught up in one
      // pass now gets spaced at its correct nominal times instead of
      // bursting out back to back.
      const tickMs = 60000 / Math.max(20, state.clock.bpm || 120) / 24;
      const nominalTime = state.clock.origin + hit.start * tickMs;
      const targetTime = nominalTime - (state.clock.pcOffsetMs || 0);
      enterPlaylistRow(hit.i, targetTime);
    }
    if (p.patternTick >= pTotal) finishPatternList();
  }
  if (p.clipArmed !== false && p.clipRunning && p.clipCount) {
    const hit = rowAtLocalTick(p.clipRows, p.clipCount, p.clipTick, 'bars');
    const rowBars = Math.max(1, (hit.row && hit.row.bars) || 4);
    const rowTick = p.clipTick - hit.start;
    const barInRow = Math.floor(rowTick / 96) + 1;
    const barInList = Math.floor(p.clipTick / 96) + 1;
    const now = document.getElementById('clNowRead');
    const read = document.getElementById('clipListProgressRead');
    const barEl = document.getElementById('clipListProgressBar');
    if (now) now.textContent = 'clip row ' + (hit.i + 1) + ' · bar ' + barInRow + ' of ' + rowBars + ' · list bar ' + barInList + ' of ' + clipListTotalBars();
    if (read) read.textContent = barInList + ' / ' + clipListTotalBars() + ' bars';
    if (barEl) barEl.style.width = (cTotal ? Math.min(100, (p.clipTick / cTotal) * 100) : 0) + '%';
    document.querySelectorAll('#plClipRows .pl-row').forEach((r, n) => r.classList.toggle('clip-now', n === hit.i));
    if (hit.i !== p.clipIndex) {
      p.clipIndex = hit.i;
    }
    if (p.clipTick >= cTotal) finishClipList();
  }
}
function finishPatternList() {
  const p = state.playlist;
  if (p.playMode === 'loop') {
    p.patternTick = 0;
    p.rowIndex = 0;
    p.preloaded = false;
    enterPlaylistRow(0);
    document.querySelectorAll('#plPatRows .pl-row').forEach((r, n) => r.classList.toggle('now', n === 0));
    return;
  }
  p.running = false;
  if (p.playMode === 'halt') {
    haltPattern();
    p.clipRunning = false;
    clockStopDevice();
    setStatus('Pattern list ended — Halt');
  } else {
    setStatus('Pattern list ended');
  }
  updateChainChrome();
}
function finishClipList() {
  const p = state.playlist;
  const mode = p.clipPlayMode || 'loop';
  releaseClipHeld();
  if (mode === 'loop') {
    p.clipTick = 0;
    p.clipIndex = 0;
    document.querySelectorAll('#plClipRows .pl-row').forEach((r, n) => r.classList.toggle('clip-now', n === 0));
    return;
  }
  p.clipRunning = false;
  if (mode === 'halt') {
    haltPattern();
    p.running = false;
    clockStopDevice();
    setStatus('Clip list ended — Halt');
  } else {
    setStatus('Clip list ended');
  }
  updateChainChrome();
}
function rowDestSlot(idx) {
  const row = state.playlist.rows[idx];
  if (!row) return null;
  if (row.type === 'eqbass') return 1;
  if (row.type === 'eqmids') return 13;
  if (row.type === 'pattern' || row.type === 'rest') return chainSlotForRow(idx);
  return null;
}
function enterPlaylistRow(idx, timestamp) {
  const p = state.playlist;
  const row = p.rows[idx];
  if (!row) return;
  const slot = rowDestSlot(idx);
  if (slot == null) { setStatus('Row ' + (idx + 1) + ' needs a type'); return; }
  pcToSlot(slot, timestamp);
  if (p.clipArmed === false) p.needStartAfterTs = false;
  const needStart = row.type === 'pattern' && p.needStartAfterTs && p.running && p.clipArmed !== false;
  if (needStart) {
    sendRT(0xFA);
    releaseAllLatched();
    p.needStartAfterTs = false;
    state.clock.halted = false;
    state.clock.seqStep = 0;
    setStatus('Chain → slot ' + slot + ' + Start (after Trigger/Sustain)');
  } else {
    setStatus('Chain → slot ' + slot + (row.type === 'rest' ? ' · blank' : (row.patternName ? ' · ' + row.patternName : '')));
  }
}
function preloadNextRow(idx) {
  return;
}
function finishPlaylist() {
  const p = state.playlist;
  if (p.playMode === 'loop') {
    state.clock.tick = 0;
    p.rowIndex = 0;
    p.preloaded = false;
    enterPlaylistRow(0);
    preloadNextRow(0);
    return;
  }
  p.running = false;
  if (p.playMode === 'halt') {
    haltPattern();
    clockStopDevice();
    setStatus('Chain ended — Halt');
  } else {
    setStatus('Chain ended — last pattern keeps playing');
  }
  updateChainChrome();
}
function playlistRowsReady() {
  const p = state.playlist;
  for (let i = 0; i < p.rowCount; i++) {
    const r = p.rows[i];
    if (!r) return false;
    if (r.type === 'rest' || r.type === 'eqbass' || r.type === 'eqmids') continue;
    if (r.type === 'pattern' && r.patternName) continue;
    return false;
  }
  return true;
}
// How long Set Chain waits after its opening transport message before
// sending CC9 (Start, as of the Continue->Start change below). Real-
// hardware logs showed Set Chain's own Division resend landing 0-1ms
// after Continue in every tested run, including the one run that held
// the right division - and in that run, the lock had actually been
// established earlier by a manual CC9 touch sent over a full second
// into a separate, already-running playback, not by Set Chain itself.
// Sent that fast, no real clock tick has gone out yet (the RAF loop
// hasn't even fired once), so the MuRF has no live MIDI clock to
// attach a division to - functionally not so different from sending it
// into a stopped device. This delay gives real ticks time to actually
// flow before CC9 arrives. 200ms was a first attempt, since confirmed
// on real hardware across a cold start (no manual pre-play) ending on
// both Halt and Pause All, and a manually-changed Division carried
// through Set Chain and Pause All - all held the right division.
const DIVISION_LOCK_DELAY_MS = 200;
// How long a genuine Halt needs to have been sitting before Set Chain's
// own Start can reliably clear it. Real-hardware testing found a ~3.6s
// gap broke MIDI outright, while every gap of 24s or more (five
// separate runs, up to ~62s) came out clean. 24000 is the shortest gap
// actually confirmed safe, not a guess - see the reasoning in
// setChainNow below for the full account. Read through state.clock so
// it's live-tweakable from the console mid-session (e.g.
// state.clock.haltSettleMs = 12000) while narrowing this down on real
// hardware, without needing a redeploy between each trial.
const HALT_SETTLE_MS = 24000;
let setChainBusy = false;
function setChainNow() {
  const p = state.playlist;
  if (setChainBusy) { setStatus('Set Chain already in progress — wait'); return; }
  if (dumpQueueBusy) { setStatus('Dumps still sending — wait'); return; }
  if (p.mode !== 'chain') { setStatus('Turn Chain on first'); return; }
  if (!p.rowCount) { setStatus('Set a row count'); return; }
  if (!playlistRowsReady()) { setStatus('Every row must be Pattern, Rest, EQ Bass, or EQ Mids'); return; }
  // Unconditional, not gated on state.clock.halted - that flag is just
  // in-memory JS state, with no way to ask the actual hardware whether
  // it's really halted, and it doesn't survive a page reload. A reload
  // right after halting the MuRF manually reproduced exactly this: the
  // flag came back false, so this guard never fired, and the dump went
  // straight into a device that was still genuinely halted - full MIDI
  // breakage, same as every other case this session. Sending Start
  // when the MuRF *wasn't* actually halted is harmless (just a normal
  // restart), so there's no reason to gate this on a flag we can't fully
  // trust - the MuRF has no real "pause" (Halt is CC20/Filter 1 Level
  // repurposed to freeze the pattern), and the addendum says that only
  // clears on Rate change, Rate CV, or MIDI Start/Continue - never on
  // SysEx or Program Change, which is exactly what a dump is about to
  // send.
  //
  // Start, not Continue: real-hardware testing (round of 9 tests) found
  // that a MuRF which had been genuinely Halted earlier in the same
  // power-on session - even once, even if the Halt was cleared
  // afterward by a manual Rate-knob turn - would come out of a
  // subsequent Set Chain in a half-broken state: the park Program
  // Change silently ignored (device keeps playing whatever pattern it
  // already had), no sync/desync LED flicker during the dump burst.
  // Only a full power cycle reliably cleared it. Continue and Start are
  // both documented to clear genuine Halt, but Continue is the lighter
  // of the two - it deliberately resumes from wherever c.tick already
  // was, where Start resets tick/seqStep to zero. If the MuRF's own
  // firmware does a more thorough internal reset on Start than on
  // Continue, that would explain why the audible Halt cleared fine
  // either way but something governing Program Change acceptance
  // stayed stuck only after Continue. Set Chain re-zeroes its own tick/
  // row bookkeeping moments later regardless, so using Start here costs
  // nothing structurally - this is a real hypothesis to test, not
  // another timing guess.
  //
  // Even Start wasn't always enough on its own: a follow-up round of
  // real-hardware tests found the deciding factor was how long the
  // Halt had been sitting before Set Chain's own Start tried to clear
  // it. A ~3.6s gap broke MIDI outright; every gap of 24s or longer
  // (five separate runs, up to ~62s) came out clean - same park
  // success, same division retention, survived Pause All/Continue
  // cycles and heavy unrelated CC traffic. HALT_SETTLE_MS below is set
  // to the shortest gap actually confirmed safe, not a fresh guess.
  setChainBusy = true;
  const sinceHalt = state.clock.haltedAt != null ? (performance.now() - state.clock.haltedAt) : Infinity;
  const settleMs = state.clock.haltSettleMs != null ? state.clock.haltSettleMs : HALT_SETTLE_MS;
  const settleWait = Math.max(0, settleMs - sinceHalt);
  if (settleWait > 0) setStatus('Letting Halt settle before Set Chain…');
  setTimeout(() => { beginSetChainSequence(); }, settleWait);
}
function beginSetChainSequence() {
  const p = state.playlist;
  clockPlay(true);
  setStatus('Locking division…');
  setTimeout(() => {
    // CC9 (Division) here, after a real gap since Start (see
    // DIVISION_LOCK_DELAY_MS above), while the clock is still
    // genuinely ticking - not after the Stop below.
    applyDivision();
    if (state.clock.running) {
      // Stop the transport before dumping - we're about to overwrite the
      // pattern slots' memory, which shouldn't happen while the MuRF is
      // actively cycling through patterns via MIDI clock. A bare Stop
      // here (no CC20) is fine - it's the halted state above that's
      // dangerous, not the clock being off.
      clockStopDevice();
    }
    const jobs = [];
    let firstSlot = null;
    for (let i = 0; i < p.rowCount; i++) {
      const row = p.rows[i];
      if (!row) continue;
      if (row.type === 'rest') {
        const slot = chainSlotForRow(i);
        jobs.push(blankDumpBytes(slot));
        if (firstSlot == null) firstSlot = slot;
      } else if (row.type === 'pattern') {
        const slot = chainSlotForRow(i);
        const bytes = row.patternName ? sysexForName(row.patternName, slot) : null;
        if (!bytes) {
          dropChain('could not dump ' + (row.patternName || 'row ' + (i + 1)));
          setChainBusy = false;
          return;
        }
        jobs.push(bytes);
        if (firstSlot == null) firstSlot = slot;
      } else if (firstSlot == null) {
        firstSlot = rowDestSlot(i);
      }
    }
    if (firstSlot == null) { setStatus('Need a Pattern or EQ row'); setChainBusy = false; return; }
    setStatus('Sending ' + jobs.length + ' dump' + (jobs.length === 1 ? '' : 's') + '…');
    sendSysexSpaced(jobs, () => {
      setChainBusy = false;
      p.setChain = true;
      p.seqHalted = false;
      p.primedSlot = firstSlot;
      p.rowIndex = 0;
      p.patternTick = 0;
      // Bare Program Change to park on the first row's slot - safe
      // again now that this whole function guarantees the MuRF is
      // never halted when it runs (the unconditional Continue above
      // clears any halt, real or merely suspected, before anything
      // else happens here). The isolating tests this session traced
      // every dropout back to Halt specifically - a dump or Program
      // Change sent while genuinely unhalted, sync or no sync, running
      // or stopped, has never once caused a problem. Only sending
      // anything but a transport message *during* Halt does.
      pcToSlot(firstSlot);
      setFollow(false);
      updateChainChrome();
      setStatus('Chain set — parked on slot ' + firstSlot + '. Press Play (Start only).');
    });
  }, DIVISION_LOCK_DELAY_MS);
}
function dropChain(reason) {
  const p = state.playlist;
  const was = !!(p.setChain || p.running);
  p.setChain = false;
  p.running = false;
  p.primedSlot = null;
  if (typeof updateChainChrome === 'function') updateChainChrome();
  setStatus(was ? ('Chain dropped — ' + reason) : reason);
}
function playlistOnPlay(fromStart) {
  const p = state.playlist;
  const wantChain = p.mode === 'chain' && p.setChain && p.rowCount > 0;
  const wantClips = p.clipArmed !== false && (p.clipCount || 0) > 0 && p.clipRows.some((r, i) => i < p.clipCount && r && r.name);
  if (p.mode === 'chain' && p.setChain && !p.rowCount) {
    dropChain('no pattern rows');
    return;
  }
  if (wantChain && !playlistRowsReady()) {
    dropChain('a pattern row is empty or incomplete');
    return;
  }
  if (p.mode === 'chain' && p.setChain && !state.output) {
    dropChain('no MIDI port');
    return;
  }
  if (fromStart) {
    p.patternTick = 0;
    p.clipTick = 0;
    p.rowIndex = 0;
    p.clipIndex = 0;
    p.preloaded = false;
    p.needStartAfterTs = false;
    p.armedRow = null;
  }
  if (wantChain) {
    p.running = true;
    p.seqHalted = false;
    setFollow(false);
    // Neither Start nor Continue sends a Program Change here - tried
    // resending one right after Start/Continue to cover for Set
    // Chain's park occasionally not sticking, but real-hardware tests
    // showed it didn't reliably fix that (still failed some starts)
    // AND correlated with the return of the double-pause/clock-desync
    // symptom that was completely absent in sessions without it. Not
    // worth trading a real cost for a fix that doesn't consistently
    // work. Row 0 is always slot 2 by design; if Set Chain's park
    // doesn't stick on a given run, the tick-driven row-change logic
    // in playlistOnTick() still reliably corrects it at the very next
    // row boundary - a much smaller cost than a chronically unsynced
    // clock.
  }
  if (wantClips) p.clipRunning = true;
  firePlaylistClips();
  updateChainChrome();
}
function sendDumpRow(i) {
  const p = state.playlist;
  if (i == null) i = p.selectedRow || 0;
  const row = p.rows[i];
  if (!row || row.type !== 'pattern' || !row.patternName) { setStatus('Row ' + (i + 1) + ' has no pattern'); return; }
  dumpNameToSlot(row.patternName, row.slot);
  setStatus('Dumped row ' + (i + 1) + ' to slot ' + row.slot);
}
function sendDumpAll() {
  const p = state.playlist;
  if (dumpQueueBusy) { setStatus('Dumps still sending — wait'); return; }
  const seen = new Set();
  const jobs = [];
  for (let i = 0; i < p.rowCount; i++) {
    const r = p.rows[i];
    if (!r || r.type !== 'pattern' || !r.patternName) continue;
    if (seen.has(+r.slot)) { setStatus('Duplicate slot ' + r.slot); return; }
    seen.add(+r.slot);
    const bytes = sysexForName(r.patternName, r.slot);
    if (!bytes) { setStatus('No pattern: ' + r.patternName); return; }
    jobs.push(bytes);
  }
  if (!jobs.length) { setStatus('Nothing to dump'); return; }
  setStatus('Sending ' + jobs.length + ' dump' + (jobs.length === 1 ? '' : 's') + '…');
  sendSysexSpaced(jobs, () => {
    setStatus('Dumped ' + jobs.length + ' pattern' + (jobs.length === 1 ? '' : 's'));
  });
}
function snapshotPlaylist() {
  const p = state.playlist;
  const lib = loadLibrary();
  const patterns = {};
  p.rows.forEach(r => {
    if (r.patternName && lib[r.patternName]) patterns[r.patternName] = lib[r.patternName];
  });
  const clips = {};
  (p.clipRows || []).forEach(r => {
    if (r && r.name && state.clock.clips && state.clock.clips[r.name]) clips[r.name] = state.clock.clips[r.name];
  });
  return {
    rowCount: p.rowCount,
    rows: JSON.parse(JSON.stringify(p.rows)),
    slotA: p.slotA,
    slotB: p.slotB,
    mode: p.mode || 'dump',
    playMode: p.playMode,
    clipPlayMode: p.clipPlayMode || 'loop',
    clipArmed: p.clipArmed !== false,
    clipCount: p.clipCount || 0,
    clipRows: JSON.parse(JSON.stringify(p.clipRows || [])),
    clips: clips,
    patterns: patterns
  };
}
function applyPlaylistSnap(snap) {
  if (!snap) return;
  const p = state.playlist;
  p.rowCount = snap.rowCount || 4;
  p.rows = snap.rows || [];
  ensurePlRows();
  p.slotA = snap.slotA || 12;
  p.slotB = snap.slotB || 24;
  p.playMode = snap.playMode || 'loop';
  p.mode = 'dump';
  p.clipName = '';
  p.clipCount = snap.clipCount || 0;
  p.clipRows = snap.clipRows || [];
  p.clipPlayMode = snap.clipPlayMode || 'loop';
  p.clipArmed = snap.clipArmed !== false;
  if (snap.clips) {
    state.clock.clips = Object.assign({}, state.clock.clips || {}, snap.clips);
    if (typeof refreshClipSelect === 'function') refreshClipSelect();
    else if (typeof writeClockClips === 'function') writeClockClips();
  }
  p.setChain = false;
  if (snap.patterns) {
    const lib = loadLibrary();
    Object.keys(snap.patterns).forEach(name => {
      if (!lib[name]) lib[name] = snap.patterns[name];
      else if (JSON.stringify(lib[name]) !== JSON.stringify(snap.patterns[name])) {
        lib[name + ' (from list)'] = snap.patterns[name];
      }
    });
    writeLibrary(lib);
    refreshLibrarySelect();
  }
  const rc = document.getElementById('plRowCount');
  if (rc) rc.value = String(p.rowCount);
  const cc = document.getElementById('plClipCount');
  if (cc) cc.value = String(p.clipCount || 0);
  renderPlaylist();
}
function exportPlaylistFile() {
  const blob = new Blob([JSON.stringify({ kind: 'murf-playlist', list: snapshotPlaylist() }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'murf-playlist.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  setStatus('Playlist file saved');
}
function importPlaylistFile(ev) {
  const file = ev.target.files && ev.target.files[0];
  ev.target.value = '';
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      applyPlaylistSnap(data.list || data);
      setStatus('Loaded playlist file');
    } catch (err) {
      setStatus('Could not read that playlist file');
    }
  };
  reader.readAsText(file);
}
function refreshPlListSelect() {
  const sel = document.getElementById('plListSelect');
  if (!sel) return;
  const lib = loadListLibrary();
  const cur = sel.value;
  sel.innerHTML = '<option value="">— lists —</option>';
  Object.keys(lib).sort().forEach(n => {
    const o = document.createElement('option');
    o.value = n;
    o.textContent = n;
    sel.appendChild(o);
  });
  if (cur && lib[cur]) sel.value = cur;
}
function fillPlClipCount() {
  const sel = document.getElementById('plClipCount');
  if (!sel) return;
  if (!sel.options.length) {
    for (let i = 0; i <= 22; i++) {
      const o = document.createElement('option');
      o.value = i;
      o.textContent = String(i);
      sel.appendChild(o);
    }
  }
  sel.value = String(state.playlist.clipCount || 0);
}
