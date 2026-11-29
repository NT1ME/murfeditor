// Internal Play / Continue / Stop, Reset All, and Sequencer playback.
exports.run = async (t) => {
  await t.fakeOut();
  await t.eval(() => { state.clock.bpm = 300; clockPlay(true); });
  await t.sleep(300);
  await t.eval(() => clockPlay(false)); // Continue
  await t.sleep(300);
  await t.eval(() => clockStopDevice());
  const sent = (await t.sent()).map((m) => m.bytes);
  const count = (f) => sent.filter(f).length;
  t.eq('one Start', count((b) => b[0] === 0xFA), 1);
  t.eq('one Continue', count((b) => b[0] === 0xFB), 1);
  t.eq('one Stop', count((b) => b[0] === 0xFC), 1);
  t.check('clock ticks sent', count((b) => b[0] === 0xF8) > 20);
  t.check('Clock Sync (CC89) armed at least once', count((b) => b[0] === 0xB0 && b[1] === 89) >= 1);
  t.eq('state after stop', await t.eval(() => ({ running: state.clock.running, source: state.clock.source })), { running: false, source: 'internal' });

  // Reset All: Stop then Halt, never a Program Change.
  await t.eval(() => { state.clock.bpm = 120; });
  await t.fakeOut();
  await t.eval(() => resetAll());
  await t.sleep(200);
  const reset = (await t.sent()).map((m) => m.bytes);
  t.check('Reset All sends Stop', reset.some((b) => b[0] === 0xFC));
  t.check('Reset All sends Halt (CC20=0)', reset.some((b) => b[0] === 0xB0 && b[1] === 20 && b[2] === 0));
  t.check('Reset All sends no Program Change', !reset.some((b) => (b[0] & 0xF0) === 0xC0));

  // Sequencer playback fires its tick-0 note.
  await t.page.click('.tab[data-tab="sequencer"]');
  await t.sleep(100);
  await t.fakeOut();
  await t.eval(() => { state.sequencer.bands[0].pulses = [0]; state.clock.running = false; state.clock.bpm = 300; seqPlay(); });
  await t.sleep(400);
  await t.eval(() => seqStop());
  const notes = (await t.sent()).map((m) => m.bytes).filter((b) => (b[0] & 0xF0) === 0x90 || (b[0] & 0xF0) === 0x80);
  t.check('Sequencer note on', notes.some((b) => (b[0] & 0xF0) === 0x90 && b[1] === 48));
  t.check('Sequencer note off', notes.some((b) => (b[0] & 0xF0) === 0x80 && b[1] === 48));
};
