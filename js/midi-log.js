// The MIDI activity log (Log tab).
// (Classic script: shares one global scope with the other js/*.js files; load order is in index.html.)

// ---------- MIDI activity log (Log tab) ----------
// Deliberately fed only from midiSend(), which Program Change, Control
// Change, SysEx, and Start/Stop/Continue all funnel through. Clock ticks
// and note on/off bypass midiSend entirely (they go straight to
// state.output.send for timestamp precision), so they never reach this
// log - no separate filtering needed to keep clock floods out of it.
const midiLog = { entries: [], max: 2000 };
const MIDI_LOG_CC_NAMES = { 9: 'Division', 89: 'Clock Sync', 90: 'Pattern Reset' };
function midiLogCcName(cc) {
  if (cc >= 20 && cc <= 27) return 'Halt/Filter ' + (cc - 19) + ' Lvl';
  return MIDI_LOG_CC_NAMES[cc] || null;
}
function midiLogTime() {
  const d = new Date();
  const p = (n, w) => String(n).padStart(w || 2, '0');
  return p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()) + '.' + p(d.getMilliseconds(), 3);
}
function describeMidiOut(bytes) {
  if (!bytes || !bytes.length) return null;
  const status = bytes[0];
  const hi = status & 0xF0;
  if (status === 0xFA) return 'Start';
  if (status === 0xFB) return 'Continue';
  if (status === 0xFC) return 'Stop';
  if (hi === 0xC0) return 'Program Change → ' + ((bytes[1] | 0) + 1);
  if (hi === 0xB0) {
    const cc = bytes[1] | 0, val = bytes[2] | 0;
    const name = midiLogCcName(cc);
    return 'CC' + cc + (name ? ' (' + name + ')' : '') + ' = ' + val;
  }
  if (status === 0xF0) {
    // Pattern dump format: F0 04 0A 05 '0081' <2-hex-char slot> ... F7
    if (bytes.length >= 10 && bytes[4] === 0x30 && bytes[5] === 0x30 && bytes[6] === 0x38 && bytes[7] === 0x31) {
      const slotStr = String.fromCharCode(bytes[8], bytes[9]);
      const slot = parseInt(slotStr, 16);
      if (!isNaN(slot)) return 'SysEx dump → slot ' + slot;
    }
    return 'SysEx (' + bytes.length + ' bytes)';
  }
  return null; // not one of the message types this log tracks
}
function logMidiOut(bytes) {
  // Deliberately no DOM work here unless the Log tab is actually the one
  // on screen. This runs inline inside midiSend(), on the same main
  // thread the clock's requestAnimationFrame loop uses to schedule F8
  // ticks - and that loop already treats a long-enough main-thread stall
  // as "the clock disappeared" and quietly drops the backlog rather than
  // bursting it out late (see startTimer()). Building/appending a DOM
  // row and forcing a scroll-into-view on every single logged message,
  // during a rapid burst of Program Changes, is exactly the kind of
  // synchronous work that could cause that stall. Queuing to a plain
  // array costs nothing comparable, so that's the only thing that runs
  // unconditionally.
  const text = describeMidiOut(bytes);
  if (!text) return;
  const entries = midiLog.entries;
  entries.push({ time: midiLogTime(), text });
  if (entries.length > midiLog.max) entries.shift();
  if (isMidiLogTabActive()) { renderMidiLogEntry(entries[entries.length - 1]); updateMidiLogCount(); }
}
function isMidiLogTabActive() {
  const v = document.getElementById('view-log');
  return !!(v && v.classList.contains('active'));
}
function renderMidiLogEntry(entry) {
  const list = document.getElementById('midiLogList');
  if (!list) return;
  const empty = list.querySelector('.empty');
  if (empty) empty.remove();
  const row = document.createElement('div');
  row.className = 'row';
  row.innerHTML = '<span class="t"></span><span class="m"></span>';
  row.querySelector('.t').textContent = entry.time;
  row.querySelector('.m').textContent = entry.text;
  list.appendChild(row);
  list.scrollTop = list.scrollHeight;
}
function renderMidiLogAll() {
  const list = document.getElementById('midiLogList');
  if (!list) return;
  if (!midiLog.entries.length) {
    list.innerHTML = '<div class="empty">Nothing logged yet — this fills in as you use the app.</div>';
  } else {
    list.innerHTML = '';
    midiLog.entries.forEach(renderMidiLogEntry);
  }
  updateMidiLogCount();
}
function updateMidiLogCount() {
  const el = document.getElementById('midiLogCount');
  if (el) el.textContent = midiLog.entries.length + ' entr' + (midiLog.entries.length === 1 ? 'y' : 'ies');
}
function clearMidiLog() {
  midiLog.entries.length = 0;
  const list = document.getElementById('midiLogList');
  if (list) list.innerHTML = '<div class="empty">Nothing logged yet — this fills in as you use the app.</div>';
  updateMidiLogCount();
}
function copyMidiLog() {
  const text = midiLog.entries.map(e => e.time + '\t' + e.text).join('\n');
  if (!text) { setStatus('Log is empty'); return; }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(
      () => setStatus('Log copied (' + midiLog.entries.length + ' entries)'),
      () => setStatus('Copy failed — clipboard permission?')
    );
  } else {
    setStatus('Clipboard not available in this browser');
  }
}
function initMidiLog() {
  const copyBtn = document.getElementById('btnMidiLogCopy');
  const clearBtn = document.getElementById('btnMidiLogClear');
  if (copyBtn) copyBtn.addEventListener('click', copyMidiLog);
  if (clearBtn) clearBtn.addEventListener('click', clearMidiLog);
}
