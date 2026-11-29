// Following an external clock (Push/Ableton) and the Relay -> MuRF toggle.
const setSync = (t, on) => t.eval((on) => {
  const row = Array.from(document.querySelectorAll('.midi-port-row')).find((r) => r.textContent.includes('Push 3'));
  const chk = row.querySelector('[data-role="sync"]');
  chk.checked = on;
  chk.dispatchEvent(new Event('change', { bubbles: true }));
}, on);

exports.run = async (t) => {
  await t.page.click('.tab[data-tab="midi"]');
  await t.fakeOut();
  await t.fakeIn('fake-push', 'Push 3');

  t.eq('before Sync: internal', await t.eval(() => ({ s: state.clock.source, badge: document.getElementById('extClockBadge').hidden, bpm: document.getElementById('bpmBox').disabled })), { s: 'internal', badge: true, bpm: false });
  await setSync(t, true);
  t.eq('after Sync: external, bpm locked, badge shown', await t.eval(() => ({ s: state.clock.source, badge: document.getElementById('extClockBadge').hidden, bpm: document.getElementById('bpmBox').disabled })), { s: 'external', badge: false, bpm: true });
  t.eq('relay button visible but off', await t.eval(() => ({ hidden: document.getElementById('btnExtRelay').hidden, on: document.getElementById('btnExtRelay').classList.contains('on'), relay: state.clock.relayToOutput })), { hidden: false, on: false, relay: false });

  // Start from the external clock; stream 48 ticks at ~120 bpm.
  await t.eval(() => { state.sequencer.bands[0].pulses = [0]; state.sequencer.running = true; state.clock.bpm = 120; });
  await t.midiIn([0xFA]);
  t.eq('external Start runs, tick 0, no CC89 armed', await t.eval(() => ({ running: state.clock.running, tick: state.clock.tick, armed: state.clock.armed })), { running: true, tick: 0, armed: false });
  const tickMs = 60000 / 120 / 24;
  for (let i = 0; i < 48; i++) { await t.sleep(tickMs); await t.midiIn([0xF8]); }
  const after = await t.eval(() => ({ tick: state.clock.tick, bpm: state.clock.bpm }));
  t.eq('48 ticks counted', after.tick, 48);
  t.check('bpm measured in the right ballpark (wall-clock timing is noisy)', after.bpm > 80 && after.bpm < 150, 'bpm ' + after.bpm);
  const sent = (await t.sent()).map((m) => m.bytes);
  t.check('Sequencer fires from external ticks', sent.some((b) => (b[0] & 0xF0) === 0x90 && b[1] === 48) && sent.some((b) => (b[0] & 0xF0) === 0x80 && b[1] === 48));
  t.check('no CC89 sent without relay', !sent.some((b) => b[0] === 0xB0 && b[1] === 89));
  t.check('no F8 forwarded without relay', !sent.some((b) => b[0] === 0xF8));

  const tickBefore = await t.eval(() => state.clock.tick);
  await t.midiIn([0x90, 60, 100]); await t.midiIn([0xB2, 7, 64]);
  t.eq('notes/CCs on the Sync port do not move the clock', await t.eval(() => state.clock.tick), tickBefore);

  await t.sleep(800);
  t.eq('stall detected after silence', await t.eval(() => state.clock.extStalled), true);
  await t.midiIn([0xF8]);
  t.eq('stall clears when ticks resume', await t.eval(() => state.clock.extStalled), false);
  await t.midiIn([0xFC]);
  t.eq('external Stop stops clock and Sequencer', await t.eval(() => ({ r: state.clock.running, s: state.sequencer.running })), { r: false, s: false });

  // Relay -> MuRF
  await t.midiIn([0xFA]);
  await t.clearSent();
  await t.eval(() => document.getElementById('btnExtRelay').click());
  const on = await t.eval(() => ({ armed: state.clock.armed, relay: state.clock.relayToOutput }));
  t.eq('relay on arms Clock Sync', on, { armed: true, relay: true });
  t.check('relay on sends CC89=127', (await t.sent()).some((m) => m.bytes[0] === 0xB0 && m.bytes[1] === 89 && m.bytes[2] === 127));
  await t.clearSent();
  for (let i = 0; i < 10; i++) { await t.sleep(20); await t.midiIn([0xF8]); }
  t.eq('10 ticks relayed as 10 F8', (await t.sent()).filter((m) => m.bytes[0] === 0xF8).length, 10);

  await t.clearSent();
  await t.eval(() => { state.clock.sysexBusyUntil = performance.now() + 150; });
  await t.midiIn([0xF8]);
  t.eq('no F8 relayed during a SysEx dump', (await t.sent()).filter((m) => m.bytes[0] === 0xF8).length, 0);
  await t.sleep(200);
  await t.midiIn([0xF8]);
  t.eq('F8 relayed again once the dump window clears', (await t.sent()).filter((m) => m.bytes[0] === 0xF8).length, 1);

  await t.clearSent();
  await t.eval(() => document.getElementById('btnExtRelay').click());
  t.eq('relay off disarms Clock Sync', await t.eval(() => ({ armed: state.clock.armed, relay: state.clock.relayToOutput })), { armed: false, relay: false });
  t.check('relay off sends CC89=0', (await t.sent()).some((m) => m.bytes[0] === 0xB0 && m.bytes[1] === 89 && m.bytes[2] === 0));
  await t.clearSent();
  await t.midiIn([0xF8]);
  t.eq('no F8 after relay off', (await t.sent()).filter((m) => m.bytes[0] === 0xF8).length, 0);

  await t.eval(() => document.getElementById('btnExtRelay').click()); // on again
  await setSync(t, false);
  t.eq('unchecking Sync resets everything', await t.eval(() => ({ s: state.clock.source, relay: state.clock.relayToOutput, hidden: document.getElementById('btnExtRelay').hidden, armed: state.clock.armed })), { s: 'internal', relay: false, hidden: true, armed: false });

  // Back to internal: ticks on its own, arms Clock Sync, bpm editable.
  await t.eval(() => { state.clock.running = false; clockPlay(true); });
  await t.sleep(300);
  t.eq('internal clock resumes', await t.eval(() => ({ s: state.clock.source, ticking: state.clock.tick > 0, armed: state.clock.armed, bpm: document.getElementById('bpmBox').disabled })), { s: 'internal', ticking: true, armed: true, bpm: false });
  await t.eval(() => clockStopDevice());
};
