// Start-up: boot() and the first call.
// (Classic script: shares one global scope with the other js/*.js files; load order is in index.html.)

function boot() {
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

boot();
