// Each global shortcut does what it says, and none fire while typing in a number box.
// Checked by effect (bytes sent, state, status), not by spying on functions.
exports.run = async (t) => {
  const { page } = t;
  const press = (k) => page.keyboard.press(k);
  const blur = () => t.eval(() => document.activeElement && document.activeElement.blur());
  const bytes = async () => (await t.sent()).map((m) => m.bytes);
  const has = (list, f) => list.some(f);
  const quiet = async () => { await t.eval(() => { if (state.clock.running) clockStopDevice(); state.clock.halted = false; }); await t.fakeOut(); };

  await page.click('.tab[data-tab="pattern"]');
  await blur();

  await quiet(); await press('Shift+Enter');
  t.check('Shift+Enter plays from the start (sends Start)', has(await bytes(), (b) => b[0] === 0xFA) && await t.eval(() => state.clock.running));
  await quiet(); await press('Meta+Enter');
  t.check('Cmd+Enter continues (sends Continue)', has(await bytes(), (b) => b[0] === 0xFB));
  await quiet(); await press('Shift+Space');
  const stop = await bytes();
  t.check('Shift+Space stops: Stop, no Halt', has(stop, (b) => b[0] === 0xFC) && !has(stop, (b) => b[0] === 0xB0 && b[1] === 20));
  await quiet(); await press('Alt+Space');
  const pause = await bytes();
  t.check('Option+Space pauses all: Stop and Halt', has(pause, (b) => b[0] === 0xFC) && has(pause, (b) => b[0] === 0xB0 && b[1] === 20 && b[2] === 0));
  t.check('...status says Pause all', /^Pause all/.test(await t.status()));
  await quiet(); await press('Alt+z');
  t.check('Option+Z resets all', /^Reset all/.test(await t.status()), await t.status());
  await quiet(); await press('Alt+x');
  t.check('Option+X resets lists', /^Lists reset/.test(await t.status()), await t.status());
  await quiet();

  await t.eval(() => { state.clock.recArm = false; state.clock.recording = false; });
  await press('Backslash');
  t.eq('Backslash arms recording', await t.eval(() => state.clock.recArm), true);
  await press('Backslash');
  t.eq('Backslash again disarms it', await t.eval(() => state.clock.recArm), false);

  await t.eval(() => { state.clock.bank = 0; });
  await press('Meta+b');
  t.eq('Cmd+B cycles the Division bank', await t.eval(() => state.clock.bank), 1);
  await t.eval(() => { state.clock.bank = 0; state.clock.div = 5; });
  await press('Meta+1');
  t.eq('Cmd+1 jumps to the bank\'s first division', await t.eval(() => state.clock.div), await t.eval(() => currentBankSlots()[0]));
  await press('Meta+0');
  t.eq('Cmd+0 jumps to the bank\'s tenth division', await t.eval(() => state.clock.div), await t.eval(() => currentBankSlots()[9]));
  await t.eval(() => { state.clock.bpm = 120; });
  await press('Meta+]');
  t.eq('Cmd+] raises the tempo', await t.eval(() => state.clock.bpm), 121);
  await press('Meta+[');
  t.eq('Cmd+[ lowers it', await t.eval(() => state.clock.bpm), 120);

  await t.eval(() => { state.mapMode = true; state.clock.div = 7; });
  await press('Meta+3');
  t.eq('Cmd+3 in map mode stores the current division in custom slot 3', await t.eval(() => [state.clock.bank, state.clock.customDivs[2]]), [2, 7]);
  await t.eval(() => { state.mapMode = false; state.clock.bank = 0; });

  await page.click('.tab[data-tab="sequencer"]');
  await blur();
  await t.eval(() => { state.sequencer.focusedBlock = null; });
  await press('Alt+ArrowRight');
  t.check('Option+Right on the Sequencer acts on the focused block', /focus it/.test(await t.status()), await t.status());
  await page.click('.tab[data-tab="pattern"]');
  await blur();
  await t.eval(() => setStatus('-'));
  await press('Alt+ArrowRight');
  t.check('Option+Right elsewhere does not', !/focus it/.test(await t.status()), await t.status());

  // Division menu: arrows step it and send the new CC9.
  await quiet();
  await t.eval(() => { const s = document.getElementById('divSelect'); s.value = '10'; s.focus(); });
  await press('ArrowDown');
  t.eq('Arrow on the Division menu steps it', await t.eval(() => document.getElementById('divSelect').value), '11');
  t.check('...and sends CC9', has(await bytes(), (b) => b[0] === 0xB0 && b[1] === 9));
  await blur();

  // Nothing fires while typing in a number box.
  for (const k of ['Backslash', 'Shift+Enter', 'Alt+z', 'Alt+x', 'Shift+Space', 'Meta+b']) {
    await quiet();
    await t.eval(() => { state.clock.recArm = false; state.clock.bank = 0; setStatus('-'); document.getElementById('bpmBox').focus(); });
    await press(k);
    const r = await t.eval(() => ({ arm: state.clock.recArm, bank: state.clock.bank, running: state.clock.running }));
    t.check('ignored in a number box: ' + k, (await bytes()).length === 0 && !r.arm && r.bank === 0 && !r.running, JSON.stringify(r) + ' ' + (await t.status()));
  }
  await blur();

  // Cmd + a letter that isn't a Cmd shortcut is left to the browser.
  await page.click('.tab[data-tab="pattern"]'); await blur(); await quiet();
  for (const k of ['Meta+l', 'Meta+m', 'Meta+p', 'Meta+t']) await press(k);
  t.eq('Cmd+L/M/P/T do not trigger the single-letter shortcuts', (await bytes()).length, 0);
  await quiet(); await press('l');
  t.check('...while plain L still toggles the LFO', (await bytes()).some((b) => b[0] === 0xB0));
  await press('l');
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
