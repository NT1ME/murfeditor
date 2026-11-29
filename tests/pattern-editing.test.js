// Drives the pattern editor entirely from the keyboard, the way TUTORIAL.md
// teaches it, and checks the resulting grid. Locks in the shortcut behaviour.
exports.run = async (t) => {
  const { page } = t;
  await t.eval(() => { localStorage.clear(); });
  await t.fakeOut();
  const snap = () => t.eval(() => state.pattern.bands.map((b, i) => (i + 1) + ':' + b.length + '[' + [...b.steps].sort((a, c) => a - c).join(',') + ']').join(' '));
  const caret = () => t.eval(() => 'b' + (state.focusedBand + 1) + '/s' + state.focusedStep + ' sel ' + state.selectedBands.map((x) => x + 1).join(',') + ' | ' + state.selectedSteps.join(','));
  const press = async (k, n = 1) => { for (let i = 0; i < n; i++) await page.keyboard.press(k); };
  const name = async (n) => { await press('Meta+s'); await t.sleep(120); await page.keyboard.press('Meta+a'); await page.keyboard.type(n); await press('Enter'); await t.sleep(80); };
  const library = () => t.eval(() => Object.keys(JSON.parse(localStorage.getItem('murf-pattern-library') || '{}')));

  await press('Backquote');

  // ---- Pulse: Init, select all bands, Set 16, then place steps with O
  await press('Meta+i'); await press('Meta+a');
  await page.click('#btnSet16');
  await press('Escape'); await press('g');
  await press('ArrowDown', 7); await press('[');
  await press('o'); for (let i = 0; i < 3; i++) { await press('ArrowRight', 4); await press('o'); }
  t.eq('Pulse: band 8 on 1 5 9 13', (await snap()).split(' ')[7], '8:16[1,5,9,13]');
  await press('ArrowUp', 3); await press('['); await press('ArrowRight', 2);
  await press('o'); for (let i = 0; i < 3; i++) { await press('ArrowRight', 4); await press('o'); }
  t.eq('Pulse: band 5 offbeats 3 7 11 15', (await snap()).split(' ')[4], '5:16[3,7,11,15]');
  await press('ArrowUp', 4); await press('['); await press("'"); await press('ArrowRight', 4);
  await press('Shift+ArrowRight', 3); await press('o');
  t.eq('Pulse: Shift+Arrow range fills 13-16', (await snap()).split(' ')[0], '1:16[13,14,15,16]');
  await press('Escape');
  await name('Pulse');
  t.eq('Cmd+S saved "Pulse" to the library', await library(), ['Pulse']);

  // ---- Stairs: Seq Write keys + Space, then F flips
  await press('Meta+i'); await press('Meta+a');
  await page.click('#btnSet8');
  await press('Escape'); await press('g'); await press('[');
  await press('n');
  for (const k of ['j', 'h', 'y', 't', 'r', 'e', 'w', 'q']) { await press(k); await press('Space'); }
  await press('n');
  t.eq('Stairs: Seq Write writes a descending staircase', await snap(), '1:8[8] 2:8[7] 3:8[6] 4:8[5] 5:8[4] 6:8[3] 7:8[2] 8:8[1]');
  await name('Stairs Up');
  await press('f');
  t.eq('F flips the bands', await snap(), '1:8[1] 2:8[2] 3:8[3] 4:8[4] 5:8[5] 6:8[6] 7:8[7] 8:8[8]');
  await name('Stairs Down');

  // ---- Drift: band lengths with Option+Arrow, phrase copy, selection-scoped invert
  await press('Meta+i'); await press('g');
  await press('ArrowDown', 7); await press('[');
  await press('Alt+ArrowRight', 15);
  await press('o'); await press('ArrowRight', 6); await press('o'); await press('ArrowRight', 3); await press('o');
  t.eq('Drift: Option+Right grows band 8 to 16, steps 1 7 10', (await snap()).split(' ')[7], '8:16[1,7,10]');
  await press('ArrowUp', 2); await press('Alt+ArrowRight', 11);
  await press('['); await press('o'); await press('ArrowRight', 4); await press('o'); await press('ArrowRight', 4); await press('o');
  t.eq('Drift: band 6 length 12', (await snap()).split(' ')[5], '6:12[1,5,9]');
  await press('ArrowUp', 2); await press('Alt+ArrowRight', 9);
  await press('['); await press('ArrowRight', 2); await press('o'); await press('ArrowRight', 5); await press('o');
  t.eq('Drift: band 4 length 10', (await snap()).split(' ')[3], '4:10[3,8]');
  await press('ArrowUp', 2); await press('Alt+ArrowRight', 6);
  await press('['); await press('Shift+ArrowRight', 1); await press('o');
  t.eq('Drift: band 2 length 7, steps 1-2', (await snap()).split(' ')[1], '2:7[1,2]');
  await press('Meta+c'); await press('Meta+ArrowRight', 3); await press('Meta+v');
  t.eq('Cmd+C / Cmd+Right / Cmd+V repeats the phrase at step 4', (await snap()).split(' ')[1], '2:7[1,2,4,5]');
  await press('Escape');
  await press('['); await press('Shift+ArrowRight', 6);
  await press('Meta+Shift+i');
  t.eq('Cmd+Shift+I inverts only the selection', (await snap()).split(' ')[1], '2:7[3,6,7]');
  await press('Meta+Shift+i'); await press('Escape');
  await t.clearSent();
  await press('p');
  t.check('P sends a pattern SysEx', (await t.sent()).some((m) => m.bytes[0] === 0xF0 && m.bytes.length > 200));
  await name('Drift');
  t.eq('three more patterns in the library', await library(), ['Pulse', 'Stairs Up', 'Stairs Down', 'Drift']);

  const drift = '1:1[] 2:7[1,2,4,5] 3:1[] 4:10[3,8] 5:1[] 6:12[1,5,9] 7:1[] 8:16[1,7,10]';
  await press('Meta+Shift+c'); await press('Meta+i'); await press('Meta+Shift+v');
  t.eq('Cmd+Shift+C / Cmd+I / Cmd+Shift+V restores the whole pattern', await snap(), drift);

  // ---- selection-scoped mirror, undo, Shift+Up/Down band selection
  await press('g');
  await press('ArrowDown', 7); await press('Shift+ArrowUp', 1); await press('['); await press('Shift+ArrowRight', 15);
  t.eq('selects bands 7-8, all 16 steps', (await caret()).split('|')[0].trim(), 'b7/s16 sel 7,8');
  await press('Meta+Shift+f');
  t.eq('Cmd+Shift+F mirrors only the selected bands', (await snap()).split(' ').slice(5).join(' '), '6:12[1,5,9] 7:16[1,7,10] 8:16[]');
  await press('Meta+z');
  t.eq('Cmd+Z undoes it', await snap(), drift);
  await press('Escape'); await press('ArrowUp', 7); await press('Shift+ArrowDown', 3);
  t.eq('Shift+Down x3 selects bands 1-4', (await caret()).split('|')[0].trim(), 'b4/s16 sel 1,2,3,4');
  await press('Shift+ArrowUp', 1);
  t.eq('Shift+Up drops the last band added', (await caret()).split('|')[0].trim(), 'b3/s16 sel 1,2,3');
};
