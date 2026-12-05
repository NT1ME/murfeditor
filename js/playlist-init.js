// Playlist page wiring (event handlers).

import { HALT_SETTLE_MS } from './constants.js';
import { state } from './state.js';
import { setStatus } from './midi-io.js';
import { resetLists } from './output.js';
import { refreshLibrarySelect, writeLibrary } from './library.js';
import { openConfirm } from './tabs-and-focus.js';
import { applyPlaylistSnap, dropChain, ensurePlRows, exportPlaylistFile, fillPlClipCount, importPlaylistFile, loadListLibrary, refreshPlListSelect, refreshPlaylistMenus, renderPlaylist, sendDumpAll, sendDumpRow, setChainNow, snapshotPlaylist, updateChainChrome, usedDumpSlots, writeListLibrary } from './playlist.js';


function initPlaylistRows() {
  const rc = document.getElementById('plRowCount');
  if (rc && !rc.options.length) {
    for (let i = 0; i <= 22; i++) {
      const o = document.createElement('option');
      o.value = i;
      o.textContent = String(i);
      rc.appendChild(o);
    }
    rc.value = String(state.playlist.rowCount);
  }
  refreshPlListSelect();
  fillPlClipCount();
  renderPlaylist();
  document.getElementById('btnPlDump')?.addEventListener('click', () => {
    state.playlist.mode = 'dump';
    dropChain('switched to Dump');
    renderPlaylist();
  });
  document.getElementById('btnPlChain')?.addEventListener('click', () => {
    state.playlist.mode = 'chain';
    dropChain('Chain mode on — press Set chain');
    renderPlaylist();
  });
  document.getElementById('plRowCount')?.addEventListener('change', (e) => {
    state.playlist.rowCount = Math.max(0, Math.min(22, parseInt(e.target.value, 10) || 0));
    dropChain('pattern row count changed');
    renderPlaylist();
  });
  document.getElementById('plClipCount')?.addEventListener('change', (e) => {
    state.playlist.clipCount = Math.max(0, Math.min(22, parseInt(e.target.value, 10) || 0));
    renderPlaylist();
  });
  document.getElementById('btnResetLists')?.addEventListener('click', resetLists);
  document.getElementById('btnResetListsPl')?.addEventListener('click', resetLists);
  document.getElementById('btnSetChain')?.addEventListener('click', setChainNow);
  (() => {
    const el = document.getElementById('haltSettleSec');
    if (!el) return;
    el.value = Math.round((state.clock.haltSettleMs != null ? state.clock.haltSettleMs : HALT_SETTLE_MS) / 1000);
    el.addEventListener('change', () => {
      const secs = Math.max(0, Math.min(120, parseInt(el.value, 10) || 0));
      el.value = secs;
      state.clock.haltSettleMs = secs * 1000;
      setStatus('Halt settle set to ' + secs + 's');
    });
  })();
  (() => {
    const el = document.getElementById('pcOffsetMs');
    if (!el) return;
    el.value = state.clock.pcOffsetMs || 0;
    el.addEventListener('change', () => {
      const ms = Math.max(0, Math.min(500, parseInt(el.value, 10) || 0));
      el.value = ms;
      state.clock.pcOffsetMs = ms;
      setStatus('PC offset set to ' + ms + 'ms early');
    });
  })();
}

function initPlaylistModes() {
  document.getElementById('btnPlSendRow')?.addEventListener('click', () => sendDumpRow());
  document.getElementById('btnPlSendAll')?.addEventListener('click', sendDumpAll);
  document.getElementById('btnPlLoop')?.addEventListener('click', () => { state.playlist.playMode = 'loop'; updateChainChrome(); });
  document.getElementById('btnPlOnce')?.addEventListener('click', () => { state.playlist.playMode = 'once'; updateChainChrome(); });
  document.getElementById('btnPlHalt')?.addEventListener('click', () => { state.playlist.playMode = 'halt'; updateChainChrome(); });
  document.getElementById('btnClArmed')?.addEventListener('click', () => {
    const p = state.playlist;
    p.clipArmed = p.clipArmed === false;
    if (!p.clipArmed) p.clipRunning = false;
    updateChainChrome();
    setStatus(p.clipArmed ? 'Clip list on' : 'Clip list bypassed — rows stay loaded');
  });
  document.getElementById('btnClLoop')?.addEventListener('click', () => { state.playlist.clipPlayMode = 'loop'; updateChainChrome(); });
  document.getElementById('btnClOnce')?.addEventListener('click', () => { state.playlist.clipPlayMode = 'once'; updateChainChrome(); });
  document.getElementById('btnClHalt')?.addEventListener('click', () => { state.playlist.clipPlayMode = 'halt'; updateChainChrome(); });
  document.getElementById('plClipRows')?.addEventListener('change', (e) => {
    const el = e.target;
    const i = parseInt(el.dataset.i, 10);
    if (isNaN(i)) return;
    ensurePlRows();
    const row = state.playlist.clipRows[i];
    if (!row) return;
    if (el.dataset.cl === 'name') row.name = el.value;
    if (el.dataset.cl === 'bars') {
      row.bars = Math.max(1, Math.min(256, parseInt(el.value, 10) || 4));
      el.blur();
    }
    renderPlaylist();
  });
}

function initPlaylistLibrary() {
  document.getElementById('btnPlRefreshLib')?.addEventListener('click', () => {
    refreshPlaylistMenus();
    setStatus('Pattern and clip menus refreshed');
  });
  document.getElementById('btnPlExportList')?.addEventListener('click', exportPlaylistFile);
  document.getElementById('btnPlImportList')?.addEventListener('click', () => document.getElementById('plListFile')?.click());
  document.getElementById('plListFile')?.addEventListener('change', importPlaylistFile);
  document.getElementById('btnPlSaveList')?.addEventListener('click', () => {
    const name = window.prompt('Name this playlist');
    if (!name) return;
    const lib = loadListLibrary();
    lib[name] = snapshotPlaylist();
    writeListLibrary(lib);
    refreshPlListSelect();
    const sel = document.getElementById('plListSelect');
    if (sel) sel.value = name;
    setStatus('Saved list ' + name);
  });
  document.getElementById('btnPlLoadList')?.addEventListener('click', () => {
    const sel = document.getElementById('plListSelect');
    const name = sel && sel.value;
    const lib = loadListLibrary();
    if (!name || !lib[name]) { setStatus('Pick a list'); return; }
    applyPlaylistSnap(lib[name]);
    setStatus('Loaded list ' + name);
  });
  document.getElementById('btnPlDeleteList')?.addEventListener('click', () => {
    const sel = document.getElementById('plListSelect');
    const name = sel && sel.value;
    if (!name) return;
    openConfirm('Delete list “' + name + '”?', () => {
      const lib = loadListLibrary();
      delete lib[name];
      writeListLibrary(lib);
      refreshPlListSelect();
      setStatus('Deleted list ' + name);
    });
  });
  document.getElementById('btnPlDeleteAllLib')?.addEventListener('click', () => {
    openConfirm('Clear the in-app pattern library? iCloud files will not be deleted.', () => {
      writeLibrary({});
      refreshLibrarySelect();
      setStatus('Library cleared (iCloud files unchanged)');
    });
  });
  document.getElementById('plPatRows')?.addEventListener('change', (e) => {
    const el = e.target;
    const i = parseInt(el.dataset.i, 10);
    if (isNaN(i)) return;
    const row = state.playlist.rows[i];
    if (!row) return;
    if (el.dataset.pl === 'type') row.type = el.value;
    if (el.dataset.pl === 'pat') row.patternName = el.value;
    if (el.dataset.pl === 'bars') {
      row.bars = Math.max(1, Math.min(256, parseInt(el.value, 10) || 4));
      el.blur();
    }
    if (el.dataset.pl === 'slot') {
      const v = parseInt(el.value, 10);
      if (usedDumpSlots(i).has(v)) { setStatus('Slot ' + v + ' already used'); renderPlaylist(); return; }
      row.slot = v;
    }
    dropChain('pattern list edited');
    renderPlaylist();
  });
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      if (tab.dataset.tab === 'playlist') {
        fillPlClipCount();
        renderPlaylist();
      }
    });
  });
}

export function initPlaylist() {
  initPlaylistRows();
  initPlaylistModes();
  initPlaylistLibrary();
}
