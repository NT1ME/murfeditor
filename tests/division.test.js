// Division from Ableton: learn it in Map External, CC value picks the division,
// and the CC9 is held until it can take effect.
const HI = [6, 12, 19, 25, 32, 38, 44, 51, 57, 64, 70, 76, 83, 89, 96, 102, 108, 115, 121, 127];
const LO = [0, 7, 13, 20, 26, 33, 39, 45, 52, 58, 65, 71, 77, 84, 90, 97, 103, 109, 116, 122];

exports.run = async (t) => {
  await t.fakeOut();
  await t.fakeIn('iac', 'IAC Driver Bus 1');
  const cc = (v, ch = 0xBF, n = 20) => t.midiIn([ch, n, v]);
  const cc9 = async () => (await t.sent()).filter((m) => m.bytes[0] === 0xB0 && m.bytes[1] === 9).map((m) => m.bytes[2]);
  const divName = () => t.eval(() => document.getElementById('divSelect').selectedOptions[0].textContent);
  const pending = () => t.eval(() => state.clock.divPending);
  const reset = async () => {
    await t.fakeOut();
    await t.eval(() => {
      const c = state.clock;
      c.running = false; c.halted = false; c.sysexBusyUntil = 0; c.divPending = false; c.div = 10; c.playStartedAt = 0;
      state.busy.dumps = false; state.busy.setChain = false;
    });
  };
  const runningLongAgo = () => t.eval(() => { clockPlay(true); state.clock.playStartedAt = performance.now() - 5000; });
  const stop = () => t.eval(() => clockStopDevice());

  // --- learn it with a real click, as a user would
  await t.page.click('#btnMapExternal');
  await t.page.click('#divSelect');
  t.eq('click arms the dropdown as a division target', await t.eval(() => state.mapExternalTarget), { id: 'divSelect', kind: 'division' });
  await t.midiIn([0x9F, 60, 100]);
  t.check('a note does not learn it', await t.eval(() => !!state.mapExternalTarget));
  await cc(1);
  t.check('CC learned', /Learned: divSelect/.test(await t.status()), await t.status());
  await t.page.click('#btnMapExternal');

  // --- every range edge lands on the right division
  await t.eval(() => { state.clock.running = true; state.clock.playStartedAt = performance.now() - 9999; });
  const bad = [];
  for (let i = 0; i < 20; i++) for (const v of [LO[i], HI[i]]) {
    await t.eval((i) => { state.clock.div = (i + 7) % 20; }, i);
    await cc(v);
    const got = await t.eval(() => state.clock.div);
    if (got !== i) bad.push(v + '->' + got + ' (wanted ' + i + ')');
  }
  t.eq('all 40 range edges', bad, []);
  await t.eval(() => { state.clock.running = false; });

  // --- other CC / channel ignored; same division is a no-op
  await reset(); await runningLongAgo();
  await cc(99);
  t.eq('CC 99 -> 16th and sends CC9=99', [await divName(), await cc9()], ['16th', [99]]);
  await t.clearSent(); await cc(100);
  t.eq('same division sends nothing', (await t.sent()).length, 0);
  await cc(29, 0xB0, 20); await cc(29, 0xBF, 21);
  t.eq('other channel / CC ignored', await divName(), '16th');
  await stop();

  // --- stopped: screen follows, CC9 held, sent once ~200 ms after Start
  await reset();
  await cc(29);
  t.eq('stopped: dropdown moves, nothing sent, held', [await divName(), await cc9(), await pending()], ['whole', [], true]);
  t.check('status says held', /held - the clock is stopped/.test(await t.status()), await t.status());
  await t.eval(() => clockPlay(true));
  await t.sleep(120);
  t.eq('still inside the 200 ms settle', await cc9(), []);
  await t.sleep(260);
  t.eq('sent once after the settle', [await cc9(), await pending()], [[29], false]);
  await stop();

  // --- just started
  await reset();
  await t.eval(() => clockPlay(true));
  await cc(48);
  t.eq('0 ms after Play: held', [await cc9(), await pending()], [[], true]);
  await t.sleep(350);
  t.eq('+350 ms: sent', await cc9(), [48]);
  await stop();

  // --- halted
  await reset(); await runningLongAgo();
  await t.eval(() => { state.clock.halted = true; });
  await cc(80); await t.sleep(250);
  t.check('halted: held', (await cc9()).length === 0 && /halted/.test(await t.status()), await t.status());
  await t.eval(() => { state.clock.halted = false; });
  await t.sleep(250);
  t.eq('un-halted: sent', await cc9(), [80]);
  await stop();

  // --- dump in flight / Set chain busy
  await reset(); await runningLongAgo();
  await t.eval(() => { state.clock.sysexBusyUntil = performance.now() + 500; });
  await cc(86); await t.sleep(300);
  t.eq('dump in flight: held', await cc9(), []);
  await t.sleep(500);
  t.eq('dump over: sent', await cc9(), [86]);
  await stop();
  await reset(); await runningLongAgo();
  await t.eval(() => { state.busy.dumps = true; });
  await cc(86); await t.sleep(300);
  const before = await cc9();
  await t.eval(() => { state.busy.dumps = false; });
  await t.sleep(250);
  t.eq('Set chain busy: held then sent', [before, await cc9()], [[], [86]]);
  await stop();

  // --- latest wins; manual pick cancels
  await reset();
  await cc(29); await cc(73); await cc(99);
  await t.eval(() => clockPlay(true));
  await t.sleep(400);
  t.eq('three CCs while held -> only the last is sent', [await cc9(), await divName()], [[99], '16th']);
  await stop();
  await reset();
  await cc(29);
  await t.eval(() => { const s = document.getElementById('divSelect'); s.value = '15'; s.dispatchEvent(new Event('change', { bubbles: true })); });
  t.eq('manual pick sends now and cancels the held one', [await pending(), await cc9()], [false, [99]]);
  await t.eval(() => clockPlay(true)); await t.sleep(400);
  t.eq('nothing extra after Play', await cc9(), [99]);
  await stop();

  // --- Reset All drops a held change
  await reset();
  await cc(29);
  await t.eval(() => resetAll());
  t.eq('Reset All drops a held change', await pending(), false);
  await t.eval(() => clockPlay(true)); await t.sleep(400);
  t.eq('...and it never goes out', await cc9(), []);
  await stop();

  // --- external clock: Ableton's Start flushes it
  await reset();
  await t.eval(() => { ensurePortRoles(state.midiInputRoles, 'iac').sync = true; setClockSource('external'); });
  await cc(54);
  t.eq('external clock, stopped: held', await cc9(), []);
  await t.midiIn([0xFA]);
  for (let i = 0; i < 30; i++) { await t.sleep(12); await t.midiIn([0xF8]); }
  t.eq('~360 ms of Ableton clock later: sent', await cc9(), [54]);
  await t.midiIn([0xFC]);
  await t.eval(() => { ensurePortRoles(state.midiInputRoles, 'iac').sync = false; setClockSource('internal'); });

  // --- no port: applies locally, nothing held
  await reset();
  await t.eval(() => { state.output = null; });
  await cc(112);
  t.eq('no port: dropdown follows, nothing held', [await divName(), await pending()], ['32nd', false]);

  // --- recorded in a take
  await reset();
  await t.eval(() => { state.clock.recArm = true; clockPlay(true); });
  await t.sleep(350);
  await cc(48);
  const take = await t.eval(() => { const x = state.clock.take.filter((e) => e.kind === 'cc' && e.cc === 9).map((e) => e.val); punchOut(); clockStopDevice(); return x; });
  t.eq('take records the CC9', take, [48]);
};
