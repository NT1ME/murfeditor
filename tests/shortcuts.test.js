// Each global shortcut calls the right function, and none fire while typing in a number box.
exports.run = async (t) => {
  const { page } = t;
  // Replace the targets with recorders (they're global functions the table looks up at call time).
  await t.eval(() => {
    window.__calls = [];
    const rec = (name) => (...a) => { window.__calls.push(name + (a.length ? ':' + a.join(',') : '')); };
    for (const n of ['clockPlay', 'pauseAll', 'clockStopDevice', 'resetAll', 'resetLists', 'punchOut', 'cycleDivBank', 'bumpBpm', 'jumpBankSlot', 'mapCustomSlot', 'seqResizeFocusedBlock']) {
      window['__orig_' + n] = window[n];
      window[n] = rec(n);
    }
  });
  const calls = () => t.eval(() => { const c = window.__calls.slice(); window.__calls.length = 0; return c; });
  const press = (k) => page.keyboard.press(k);
  const expectKey = async (label, key, expected) => { await calls(); await press(key); t.eq(label, await calls(), expected); };

  await page.click('.tab[data-tab="pattern"]');
  await t.eval(() => document.activeElement && document.activeElement.blur());

  await expectKey('Shift+Enter plays from the start', 'Shift+Enter', ['clockPlay:true']);
  await expectKey('Cmd+Enter continues', 'Meta+Enter', ['clockPlay:false']);
  await expectKey('Option+Space pauses all', 'Alt+Space', ['pauseAll']);
  await expectKey('Shift+Space stops', 'Shift+Space', ['clockStopDevice']);
  await expectKey('Option+Z resets all', 'Alt+z', ['resetAll']);
  await expectKey('Option+X resets lists', 'Alt+x', ['resetLists']);
  await expectKey('Backslash arms / punches out', 'Backslash', ['punchOut']);
  await expectKey('Cmd+B cycles the bank', 'Meta+b', ['cycleDivBank']);
  await expectKey('Cmd+1 jumps to slot 0', 'Meta+1', ['jumpBankSlot:0']);
  await expectKey('Cmd+0 jumps to slot 9', 'Meta+0', ['jumpBankSlot:9']);
  await expectKey('Cmd+] raises tempo', 'Meta+]', ['bumpBpm:1']);
  await expectKey('Cmd+[ lowers tempo', 'Meta+[', ['bumpBpm:-1']);

  // Cmd+digit assigns a slot instead while Map mode is on.
  await t.eval(() => { state.mapMode = true; });
  await expectKey('Cmd+3 in map mode assigns slot 2', 'Meta+3', ['mapCustomSlot:2']);
  await t.eval(() => { state.mapMode = false; });

  // Sequencer-only: Option+Right resizes the focused block.
  await page.click('.tab[data-tab="sequencer"]');
  await t.eval(() => document.activeElement && document.activeElement.blur());
  await expectKey('Option+Right on the Sequencer resizes the block', 'Alt+ArrowRight', ['seqResizeFocusedBlock:1']);
  await expectKey('Option+Left on the Sequencer shrinks it', 'Alt+ArrowLeft', ['seqResizeFocusedBlock:-1']);
  await page.click('.tab[data-tab="pattern"]');
  await t.eval(() => document.activeElement && document.activeElement.blur());
  await expectKey('Option+Right elsewhere does not resize', 'Alt+ArrowRight', []);

  // Division menu: arrows step it and send.
  await t.eval(() => { window.applyDivision = (window.__orig_applyDivision = window.applyDivision, () => window.__calls.push('applyDivision')); document.getElementById('divSelect').value = '10'; document.getElementById('divSelect').focus(); });
  await expectKey('Arrow on the Division menu steps it', 'ArrowDown', ['applyDivision']);
  t.eq('...and moved one entry', await t.eval(() => document.getElementById('divSelect').value), '11');
  await t.eval(() => document.activeElement.blur());

  // Nothing fires while typing in a number box.
  await t.eval(() => document.getElementById('bpmBox').focus());
  for (const k of ['Backslash', 'Shift+Enter', 'Alt+z', 'Alt+x', 'Shift+Space', 'Meta+b']) {
    await t.eval(() => document.getElementById('bpmBox').focus()); // Enter commits and blurs it, so re-focus each time
    await expectKey('ignored in a number box: ' + k, k, []);
  }
  await t.eval(() => document.activeElement.blur());
  await exports.runCmd(t);
};

// ---- Cmd shortcuts: each should "click" the right button for the current tab.
exports.runCmd = async (t) => {
  const { page } = t;
  const ids = ['btnDeleteClip', 'btnPlDeleteList', 'btnClearAll', 'btnSaveProject', 'btnSaveClip', 'btnPlSaveList', 'btnSaveLibrary', 'btnOpenProject', 'btnLoadClip', 'btnPlLoadList', 'btnLoadLibrary', 'btnInvertSel', 'btnInitPattern', 'btnFlipSel', 'btnSelectAllBands', 'btnCopyPattern', 'btnCopyBand', 'btnPastePattern', 'btnPasteBand'];
  await t.eval((ids) => {
    window.__clicks = [];
    ids.forEach((id) => { const el = document.getElementById(id); if (el) el.addEventListener('click', (ev) => { window.__clicks.push(id); ev.stopImmediatePropagation(); ev.preventDefault(); }, true); });
  }, ids);
  const clicks = () => t.eval(() => { const c = window.__clicks.slice(); window.__clicks.length = 0; return c; });
  const tab = async (name) => { await page.click('.tab[data-tab="' + name + '"]'); await t.eval(() => document.activeElement && document.activeElement.blur()); await clicks(); };
  const expectKey = async (label, key, expected) => { await clicks(); await page.keyboard.press(key); t.eq(label, await clicks(), expected); };

  await tab('pattern');
  await expectKey('Cmd+X clears all steps', 'Meta+x', ['btnClearAll']);
  await expectKey('Cmd+S saves to the library', 'Meta+s', ['btnSaveLibrary']);
  await expectKey('Cmd+Shift+S saves the project', 'Meta+Shift+s', ['btnSaveProject']);
  await expectKey('Cmd+O loads from the library', 'Meta+o', ['btnLoadLibrary']);
  await expectKey('Cmd+Shift+O opens a project', 'Meta+Shift+o', ['btnOpenProject']);
  await expectKey('Cmd+I initialises the pattern', 'Meta+i', ['btnInitPattern']);
  await expectKey('Cmd+Shift+I inverts the selection', 'Meta+Shift+i', ['btnInvertSel']);
  await expectKey('Cmd+Shift+F flips the selection', 'Meta+Shift+f', ['btnFlipSel']);
  await expectKey('plain Cmd+F does nothing (but is swallowed)', 'Meta+f', []);
  await expectKey('Cmd+A selects all bands', 'Meta+a', ['btnSelectAllBands']);
  await expectKey('Cmd+C copies the band selection', 'Meta+c', ['btnCopyBand']);
  await expectKey('Cmd+Shift+C copies the pattern', 'Meta+Shift+c', ['btnCopyPattern']);
  await expectKey('Cmd+V pastes the band selection', 'Meta+v', ['btnPasteBand']);
  await expectKey('Cmd+Shift+V pastes the pattern', 'Meta+Shift+v', ['btnPastePattern']);
  await tab('clock');
  await expectKey('Clips tab: Cmd+X deletes the clip', 'Meta+x', ['btnDeleteClip']);
  await expectKey('Clips tab: Cmd+S saves the clip', 'Meta+s', ['btnSaveClip']);
  await expectKey('Clips tab: Cmd+O loads the clip', 'Meta+o', ['btnLoadClip']);
  await tab('playlist');
  await expectKey('Playlist tab: Cmd+X deletes the list', 'Meta+x', ['btnPlDeleteList']);
  await expectKey('Playlist tab: Cmd+S saves the list', 'Meta+s', ['btnPlSaveList']);
  await expectKey('Playlist tab: Cmd+O loads the list', 'Meta+o', ['btnPlLoadList']);
};
