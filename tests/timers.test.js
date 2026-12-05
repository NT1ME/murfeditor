// Halting the MuRF cancels any Program Change / SysEx still waiting on a timer,
// because those must never reach a halted MuRF. Note-offs are never cancelled.
exports.run = async (t) => {
  const kinds = async () => (await t.sent()).map((m) => m.bytes[0] === 0xF0 ? 'SX' : (m.bytes[0] & 0xF0) === 0xC0 ? 'PC' : (m.bytes[0] === 0xFA ? 'START' : (m.bytes[0] & 0xF0) === 0xB0 ? 'CC' + m.bytes[1] : (m.bytes[0] & 0xF0) === 0x80 ? 'OFF' + m.bytes[1] : 'x'));
  const fresh = async () => {
    await t.fakeOut();
    await t.eval(() => { state.clock.halted = false; state.clock.sysexBusyUntil = 0; state.busy.dumps = false; state.busy.setChain = false; state.busy.panel = false; });
  };

  // ---- Send state, then Reset All before its PC + dump go out
  await fresh();
  await t.page.click('#btnSendState');
  await t.sleep(80);
  await t.eval(() => { window.__sent.length = 0; resetAll(); });
  t.check('Reset All reports what it cancelled', /Reset all — cancelled Send state/.test(await t.status()), await t.status());
  await t.sleep(900);
  const after = await kinds();
  t.check('no Program Change after the Halt', !after.includes('PC'), after.join(' '));
  t.check('no SysEx after the Halt', !after.includes('SX'), after.join(' '));
  t.eq('Send state is free to use again', await t.eval(() => state.busy.panel), false);

  // ---- Set chain waiting for a recent Halt to settle, then Halt again
  const chainSetup = () => t.eval(() => {
    const p = state.playlist;
    p.mode = 'chain'; p.rowCount = 2;
    p.rows[0] = { type: 'rest', slot: 2, bars: 4 }; p.rows[1] = { type: 'rest', slot: 3, bars: 4 };
  });
  await fresh(); await chainSetup();
  await t.eval(() => { state.clock.haltedAt = performance.now(); state.clock.haltSettleMs = 600; setChainNow(); });
  t.check('Set chain is waiting for the Halt to settle', /settle/.test(await t.status()), await t.status());
  await t.eval(() => { window.__sent.length = 0; haltPattern(); });
  await t.sleep(1200);
  const k2 = await kinds();
  t.check('cancelled chain sends no Start', !k2.includes('START'), k2.join(' '));
  t.check('cancelled chain sends no SysEx', !k2.includes('SX'), k2.join(' '));
  t.eq('Set chain is free to use again', await t.eval(() => state.busy.setChain), false);

  // ---- Set chain halfway through its dumps, then Halt
  await fresh(); await chainSetup();
  await t.eval(() => { state.clock.haltSettleMs = 0; state.clock.haltedAt = null; setChainNow(); });
  // Start, ~200 ms division lock, then the first dump; the second follows DUMP_GAP_MS later
  for (let i = 0; i < 40 && !(await kinds()).includes('SX'); i++) await t.sleep(25);
  await t.eval(() => { window.__sent.length = 0; haltPattern(); });
  t.check('Halt mid-chain reports the cancel', /cancelled Set chain/.test(await t.status()), await t.status());
  await t.sleep(900);
  const k3 = await kinds();
  t.check('no further dumps after the Halt', !k3.includes('SX'), k3.join(' '));
  t.check('no parking Program Change after the Halt', !k3.includes('PC'), k3.join(' '));
  t.eq('dump queue and Set chain are free again', await t.eval(() => [state.busy.dumps, state.busy.setChain, state.playlist.setChain]), [false, false, false]);

  // ---- a chain that is left alone still completes
  await fresh(); await chainSetup();
  await t.eval(() => { state.clock.haltSettleMs = 0; state.clock.haltedAt = null; setChainNow(); });
  await t.sleep(1400);
  const k4 = await kinds();
  t.eq('uncancelled chain: Start, two dumps, then the parking PC', [k4.includes('START'), k4.filter((k) => k === 'SX').length, k4[k4.length - 1]], [true, 2, 'PC']);
  t.eq('chain is set', await t.eval(() => state.playlist.setChain), true);

  // ---- note-offs are never cancelled
  await fresh();
  await t.eval(() => { pulseNote(MURF_NOTE_STEP); haltPattern(); });
  await t.sleep(150);
  t.check('a Step note-off still goes out after a Halt', (await kinds()).includes('OFF108'));
};
