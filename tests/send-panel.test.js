// Send panel / Send state: which CCs, how they're spaced, and when they refuse.
const msgs = (sent) => sent.map((m) => ({ b: m.bytes, ts: m.ts, at: m.at }));

exports.run = async (t) => {
  const setup = async () => {
    await t.fakeOut();
    await t.eval(() => { state.clock.halted = false; state.clock.sysexBusyUntil = 0; state.busy.dumps = false; });
  };
  await t.eval(() => {
    const set = (id, v) => { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); };
    set('slider-cc-2', 33); set('slider-cc-7', 90);
  });

  await setup();
  await t.page.click('#btnSendPanel');
  t.check('status says sending', /Sending/.test(await t.status()));
  await t.sleep(500);
  const sent = msgs(await t.sent());
  const ccs = sent.filter((m) => (m.b[0] & 0xF0) === 0xB0);
  t.eq('panel CC order', ccs.map((m) => m.b[1]), [1, 2, 3, 7, 8, 70, 68, 85, 86, 87]);
  t.check('every message timestamped', ccs.every((m) => m.ts != null));
  t.check('messages spaced >= 20 ms', ccs.slice(1).every((m, i) => m.ts - ccs[i].ts >= 20));
  t.check('no PC or SysEx', !sent.some((m) => (m.b[0] & 0xF0) === 0xC0 || m.b[0] === 0xF0));
  t.eq('values carried', [ccs.find((m) => m.b[1] === 2).b[2], ccs.find((m) => m.b[1] === 7).b[2]], [33, 90]);
  t.check('final status', /^Panel sent/.test(await t.status()));

  // Send state = the same CCs, then a PC, then SysEx >= 250 ms after.
  await setup();
  await t.page.click('#btnSendState');
  await t.sleep(900);
  const st = msgs(await t.sent());
  const order = st.map((m) => m.b[0] === 0xF0 ? 'SX' : (m.b[0] & 0xF0) === 0xC0 ? 'PC' : 'CC');
  t.check('CCs, then PC, then SysEx', order.join('').replace(/CC+/, 'CC') === 'CCPCSX', order.join(' '));
  const pc = st.find((m) => (m.b[0] & 0xF0) === 0xC0), sx = st.find((m) => m.b[0] === 0xF0);
  t.check('SysEx >= 245 ms after the PC', sx.at - pc.at >= 245, String(sx.at - pc.at));
  t.check('Send state never sends CC89', !st.some((m) => m.b[0] === 0xB0 && m.b[1] === 89));

  // Refusals send nothing.
  await setup(); await t.eval(() => { state.clock.halted = true; });
  await t.page.click('#btnSendPanel');
  t.check('halted: refused, nothing sent', /halted/.test(await t.status()) && (await t.sent()).length === 0);
  await setup(); await t.eval(() => { state.busy.dumps = true; });
  await t.page.click('#btnSendState');
  t.check('dump busy: refused, nothing sent', /Dumps|Set Chain|wait/.test(await t.status()) && (await t.sent()).length === 0);
  await t.eval(() => { state.busy.dumps = false; });
  await setup();
  await t.page.click('#btnSendPanel'); await t.page.click('#btnSendPanel');
  t.check('second click while sending refused', /already in progress/.test(await t.status()));
  await t.sleep(500);
  t.eq('only one set of 10 went out', (await t.sent()).filter((m) => m.bytes[0] === 0xB0).length, 10);
  await t.eval(() => { state.output = null; });
  await t.page.click('#btnSendPanel');
  t.check('no port: asks for one', /port/i.test(await t.status()));

  // Behind an in-flight dump the first CC is pushed out.
  await setup();
  await t.eval(() => { state.clock.sysexBusyUntil = performance.now() + 400; });
  await t.page.click('#btnSendPanel');
  await t.sleep(100);
  const lead = await t.eval(() => window.__sent[0].ts - performance.now());
  t.check('first CC waits for the dump (>= ~250 ms ahead)', lead >= 250, String(lead));
  await t.sleep(700);
};
