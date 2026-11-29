// Characterization of Tab / Shift+Tab / Option+Tab / G / tab-cycling / single-key
// pattern shortcuts exactly as they behave today, so the handler can be
// reorganised without changing anything. (Dropdowns are "armed" rather than
// focused, so document.activeElement reads BODY when Option+Tab lands on one.)
exports.run = async (t) => {
  const { page } = t;
  const act = () => t.eval(() => { const a = document.activeElement; return a ? (a.id || (a.dataset.band != null && 'band' + a.dataset.band) || a.tagName) : null; });
  const seq = async (key, n) => { const o = []; for (let i = 0; i < n; i++) { await page.keyboard.press(key); o.push(await act()); } return o; };
  const tabName = () => t.eval(() => (document.querySelector('.tab.active, .tab.on') || {}).dataset.tab);
  await t.fakeOut();
  await page.click('.tab[data-tab="pattern"]');
  await t.eval(() => document.activeElement.blur());

  t.eq('Tab walks the controls', await seq('Tab', 8), ['btnClockArm', 'btnPlay', 'btnClockStop', 'btnContinue', 'btnPauseAll', 'btnRecord', 'btnPlayClip', 'bpmBox']);
  t.eq('Shift+Tab walks back', await seq('Shift+Tab', 4), ['btnPlayClip', 'btnRecord', 'btnPauseAll', 'btnContinue']);
  t.eq('Option+Tab jumps between sections', await seq('Alt+Tab', 4), ['btnGlobalPatternReset', 'BODY', 'btnSendPattern', 'btnSelectAllBands']);
  t.eq('Option+Shift+Tab jumps back', await seq('Alt+Shift+Tab', 2), ['btnSendPattern', 'BODY']);

  await page.keyboard.press('g');
  t.eq('G focuses the grid and remembers where you were', [await act(), await t.eval(() => state.lastTabId)], ['patternGrid', 'patternSlot']);
  t.eq('Tab after G', await seq('Tab', 2), ['BODY', 'patternLfo']);

  await page.keyboard.press('Control+Tab');
  t.eq('Ctrl+Tab cycles the page forward', await tabName(), 'keyboard');
  await t.eval(() => document.activeElement && document.activeElement.blur()); // ` is ignored inside a number box
  await page.keyboard.press('Backquote');
  t.eq('` cycles forward', await tabName(), 'stack');
  await page.keyboard.press('Shift+Backquote');
  t.eq('Shift+` cycles back', await tabName(), 'keyboard');

  await page.click('.tab[data-tab="pattern"]');
  await t.eval(() => document.activeElement.blur());
  const cell = () => t.eval(() => getComputedStyle(document.getElementById('patternGrid')).getPropertyValue('--cell'));
  const c0 = await cell(); await page.keyboard.press('='); const c1 = await cell(); await page.keyboard.press('-');
  const px = (v) => parseInt(v, 10);
  t.check('= zooms in by 2px', px(c1) === px(c0) + 2, c0 + ' -> ' + c1);
  t.eq('- zooms back out', await cell(), c0);
  await page.keyboard.press('g');
  const step = () => t.eval(() => state.focusedStep);
  await page.keyboard.press("'"); t.eq("' jumps 8 steps on", await step(), 9);
  await page.keyboard.press(';'); t.eq('; jumps 8 back', await step(), 1);
  await page.keyboard.press(']'); t.eq('] goes to step 64', await step(), 64);
  await page.keyboard.press('['); t.eq('[ goes to step 1', await step(), 1);

  // , and . set lengths to the shortest / longest of the selected bands
  await t.eval(() => { state.pattern.bands.forEach((b, i) => { b.length = 4 + i; }); buildGrid(); });
  await page.keyboard.press('Meta+a'); await page.keyboard.press('Escape'); await page.keyboard.press('g');
  await t.eval(() => { state.selectedBands = [0, 1, 2]; });
  await page.keyboard.press('.');
  t.eq('. makes the selected bands as long as the longest', await t.eval(() => state.pattern.bands.slice(0, 4).map((b) => b.length)), [6, 6, 6, 7]);
  await page.keyboard.press(',');
  t.eq(', makes them as short as the shortest', await t.eval(() => state.pattern.bands.slice(0, 4).map((b) => b.length)), [6, 6, 6, 7]);
  await t.eval(() => { state.selectedBands = [0, 3]; state.pattern.bands[0].length = 5; });
  await page.keyboard.press(',');
  t.eq(', on bands 1 and 4 uses the shortest of those', await t.eval(() => [state.pattern.bands[0].length, state.pattern.bands[3].length]), [5, 5]);
};
