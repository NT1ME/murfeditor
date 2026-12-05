// Start-up: boot() and the first call.

import { applySnapshot, persistSession, restoreSession, state } from './state.js';
import { initMIDI, refreshPorts, selectPort, setStatus } from './midi-io.js';
import { initMidiLog } from './midi-log.js';
import { initMapExternal } from './map-external.js';
import { buildGrid } from './pattern-grid.js';
import { initMainControls } from './main-controls.js';
import { initPatternToolbar } from './pattern-toolbar.js';
import { initGlobalResets, initKeyboard, initPerfComputerKeys, initStack } from './performance.js';
import { initFactoryPresets } from './library.js';
import { initConfirm, initTabs } from './tabs-and-focus.js';
import { initMapAndHelp } from './help-and-hints.js';
import { initClock } from './clock.js';
import { initShortcuts } from './shortcuts.js';
import { initSequencer } from './sequencer.js';
import { initPlaylist } from './playlist-init.js';
import { APP_BUILD } from './version.js';


export function boot() {
  document.getElementById('buildStamp').textContent = 'build ' + APP_BUILD.date + ' · ' + APP_BUILD.commit;
  const saved = restoreSession();
  if (saved && saved.pattern) {
    applySnapshot(saved.pattern);
    state.channel = saved.channel || 1;
    state.visibleSteps = 64;
    const ch = document.getElementById('midiChannel');
    if (ch) ch.value = String(state.channel);
  }

  initTabs();
  initMidiLog();
  initMainControls();
  initPatternToolbar();
  buildGrid();
  initKeyboard();
  initStack();
  initPerfComputerKeys();
  initGlobalResets();
  initFactoryPresets();
  initConfirm();
  document.querySelectorAll('button').forEach(btn => {
    if (btn.classList.contains('toggle')) return;
    btn.addEventListener('click', () => {
      btn.classList.add('pressed');
      setTimeout(() => btn.classList.remove('pressed'), 220);
    });
  });
  initShortcuts();
  initMapAndHelp();
  initMapExternal();
  initClock();
  initPlaylist();
  initSequencer();
  initMIDI().then(() => {
    if (saved && saved.portId) {
      const sel = document.getElementById('midiPort');
      if (sel.querySelector('option[value="' + saved.portId + '"]')) {
        sel.value = saved.portId;
        selectPort(saved.portId);
      }
    }
  });

  document.getElementById('midiPort').addEventListener('change', (e) => {
    selectPort(e.target.value);
    persistSession();
  });
  document.getElementById('btnRefreshMidi').addEventListener('click', refreshPorts);

  setStatus('MIDI MuRF Editor v3.0 — playlist ready');
}
