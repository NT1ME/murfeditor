// Project save/load (merge-on-open) and the Send state / Send panel buttons.
// (Classic script: shares one global scope with the other js/*.js files; load order is in index.html.)

function collectProject() {
  return {
    v: 2,
    pattern: {
      slot: state.pattern.slot,
      lfo: state.pattern.lfo,
      bands: state.pattern.bands.map(b => ({ length: b.length, steps: [...b.steps] }))
    },
    panel: snapshotPanel(),
    perfMode: state.perfMode,
    notePriority: !!state.notePriority,
    latch: !!state.latch,
    visibleSteps: state.visibleSteps || 64,
    bpm: state.clock.bpm,
    div: state.clock.div,
    clipMode: state.clock.clipMode || 'loop',
    clipBars: state.clock.clipBars || 0,
    clips: state.clock.clips,
    clipName: document.getElementById('clipSelect')?.value || '',
    library: loadLibrary(),
    rows: loadRows(),
    lists: loadListLibrary(),
    playlist: snapshotPlaylist(),
    digits: loadDigitMap(),
    divBank: state.clock.bank || 0,
    customDivs: (state.clock.customDivs || defaultCustomDivs()).slice(),
    remoteMappings: state.remoteMappings,
    midiInputRoles: state.midiInputRoles,
    midiOutputRoles: state.midiOutputRoles
  };
}
function applyProject(p) {
  if (!p || typeof p !== 'object') throw new Error('not an object');
  const errs = [];
  const tally = { n: 0 };
  try {
    if (p.pattern && p.pattern.bands) {
      state.pattern.slot = p.pattern.slot || 12;
      state.pattern.lfo = p.pattern.lfo || 0;
      state.pattern.bands = p.pattern.bands.map(b => ({ length: b.length || 1, steps: new Set(b.steps || []) }));
    }
  } catch (e) { errs.push('pattern'); }
  try { if (p.panel) applyPanel(p.panel); } catch (e) { errs.push('panel'); }
  try {
    if (p.bpm) { state.clock.bpm = p.bpm; const b = document.getElementById('bpmBox'); if (b) b.value = p.bpm; }
    if (p.div != null) { state.clock.div = p.div; const s = document.getElementById('divSelect'); if (s) s.value = String(p.div); }
  } catch (e) { errs.push('clock'); }
  try {
    if (p.clips) { state.clock.clips = mergeNamed(state.clock.clips, p.clips, tally); writeClockClips(); refreshClipSelect(); }
    if (p.clipName && state.clock.clips[p.clipName]) {
      state.clock.clip = state.clock.clips[p.clipName];
      const sel = document.getElementById('clipSelect'); if (sel) sel.value = p.clipName;
    }
  } catch (e) { errs.push('clips'); }
  try { if (p.library) writeLibrary(mergeNamed(loadLibrary(), p.library, tally)); } catch (e) { errs.push('library'); }
  try {
    if (p.rows) {
      writeRows(mergeNamed(loadRows(), p.rows, tally));
    }
  } catch (e) { errs.push('rows'); }
  try { if (p.digits) { writeDigitMap(Object.assign({}, loadDigitMap(), p.digits)); applyKbdHints(); } } catch (e) { errs.push('digits'); }
  try {
    if (p.remoteMappings) state.remoteMappings = Object.assign({}, state.remoteMappings, p.remoteMappings);
    if (p.midiInputRoles) state.midiInputRoles = Object.assign({}, state.midiInputRoles, p.midiInputRoles);
    if (p.midiOutputRoles) state.midiOutputRoles = Object.assign({}, state.midiOutputRoles, p.midiOutputRoles);
    if (p.remoteMappings || p.midiInputRoles || p.midiOutputRoles) {
      saveRemoteMappings();
      saveMidiRoles();
      const anySync = Object.values(state.midiInputRoles).some(r => r && r.sync);
      setClockSource(anySync ? 'external' : 'internal');
      if (isMidiTabActive()) renderMidiTab();
    }
  } catch (e) { errs.push('midi mappings'); }
  try {
    if (p.customDivs && p.customDivs.length === 10) state.clock.customDivs = p.customDivs.slice();
    if (p.divBank != null) state.clock.bank = p.divBank;
    if (p.clipMode) state.clock.clipMode = p.clipMode;
    if (p.clipBars != null) {
      state.clock.clipBars = p.clipBars;
      const bb = document.getElementById('clipBarsBox');
      if (bb) bb.value = p.clipBars;
    }
    updateBankLabel();
  } catch (e) { errs.push('divs'); }
  try {
    if (p.perfMode) state.perfMode = p.perfMode;
    if (p.notePriority != null) state.notePriority = !!p.notePriority;
    if (p.latch != null) state.latch = !!p.latch;
    if (p.visibleSteps) state.visibleSteps = p.visibleSteps;
  } catch (e) { errs.push('ui'); }
  try {
    if (p.lists) writeListLibrary(mergeNamed(loadListLibrary(), p.lists, tally));
    if (p.playlist) applyPlaylistSnap(p.playlist);
    if (state.playlist) {
      state.playlist.mode = 'dump';
      state.playlist.setChain = false;
      state.playlist.running = false;
      state.playlist.clipRunning = false;
    }
    refreshPlListSelect();
    renderPlaylist();
  } catch (e) { errs.push('playlist'); }
  state.clock.running = false; state.clock.recording = false; state.clock.recArm = false; state.clock.armed = false;
  // relayToOutput arms CC89 and the Relay button's visible "on" state
  // together (setExtRelayToOutput) - armed is being force-cleared
  // directly above, same as this whole block already does rather
  // than sending a live CC89 message mid-load, so relayToOutput and
  // the button need the same direct reset or they'd be left showing
  // "on" for something that's actually off.
  state.clock.relayToOutput = false;
  state.clock.divPending = false;
  document.getElementById('btnExtRelay')?.classList.remove('on');
  if (state.playlist) {
    state.playlist.running = false;
    state.playlist.clipRunning = false;
    state.playlist.patternTick = 0;
    state.playlist.clipTick = 0;
  }
  if (state.sequencer) seqStopSilent();
  stopTimer();
  persistSession();
  buildGrid();
  try { refreshLibrarySelect(); } catch (e) { errs.push('library-list'); }
  try { if (typeof window._refreshRowSelect === 'function') window._refreshRowSelect(); } catch (e) { errs.push('rows-list'); }
  updateClockReadout();
  updateChainChrome();
  setStatus(errs.length ? ('Project loaded with errors: ' + errs.join(', '))
    : 'Project loaded — merged with your saved items, nothing sent'
      + (tally.n ? ' (' + tally.n + ' of yours kept as "(before load)")' : ''));
}
function sendAppState() {
  // Main values first (spaced out), then the slot's Program Change,
  // then the pattern dump a beat later - never all in one instant.
  const n = sendPanelStaggered(release => {
    sendPC((state.pattern.slot | 0) - 1);
    setTimeout(() => {
      sendCurrentPattern();
      release();
      setStatus('State sent - Main + pattern. Filter levels, Rate and Clock Sync skipped');
    }, DUMP_GAP_MS);
  });
  if (n === false) return;
  flashBtn('btnSendState');
  setStatus('Sending state...');
}

function initProjectControls() {
  document.getElementById('btnSendState')?.addEventListener('click', sendAppState);
  document.getElementById('btnSendPanel')?.addEventListener('click', () => {
    const n = sendPanelStaggered(release => {
      release();
      setStatus('Panel sent - Main values only. Filter levels, Rate and Clock Sync skipped');
    });
    if (n === false) return;
    flashBtn('btnSendPanel');
    setStatus('Sending ' + n + ' Main values...');
  });
  document.getElementById('btnSaveProject')?.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(collectProject(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'murf-project.json';
    a.click();
    setStatus('Project downloaded');
  });
  document.getElementById('btnOpenProject')?.addEventListener('click', () => document.getElementById('projectFile')?.click());
  document.getElementById('projectFile')?.addEventListener('change', ev => {
    const f = ev.target.files && ev.target.files[0];
    ev.target.value = '';
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const p = JSON.parse(r.result);
        applyProject(p);
      } catch (e) {
        setStatus('Bad project file (not JSON from Save project)');
      }
    };
    r.readAsText(f);
  });
}
