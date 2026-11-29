// Opening a project merges with what you have, and sends nothing to the MuRF.
const fs = require('fs');
const os = require('os');
const path = require('path');

exports.run = async (t) => {
  const file = path.join(os.tmpdir(), 'murf-test-project.json');
  const bands = Array.from({ length: 8 }, () => ({ length: 16, steps: [1, 5] }));
  fs.writeFileSync(file, JSON.stringify({
    v: 2,
    pattern: { slot: 5, lfo: 0, bands },
    panel: { 1: 11 },
    library: { 'Old pattern': { hex: '00', slot: 5, panel: {} } },
    clips: { 'Old clip': { bpm: 120, bars: 1, events: [] } },
    rows: { 'old row': { length: 4, steps: [1] } },
    lists: { 'Old list': { rowCount: 1 } },
    playlist: { rowCount: 2, rows: [{ type: 'pattern', patternName: 'Old pattern', slot: 2, bars: 4 }, { type: 'rest', slot: 3, bars: 2 }], clipCount: 1, clipRows: [{ name: 'Old clip', bars: 8 }], mode: 'chain', clipArmed: true, patterns: {}, clips: {} },
    autoSend: true,
  }));
  await t.fakeOut();
  await t.eval(() => {
    localStorage.setItem('murf-pattern-library', JSON.stringify({ 'Old pattern': { hex: '99', slot: 5, panel: {} }, 'NEW since save': { hex: '11', slot: 6, panel: {} } }));
    localStorage.setItem('murf-rows', JSON.stringify({ 'new row': { length: 2, steps: [1] } }));
    state.clock.clips = { 'NEW clip': { bpm: 120, bars: 1, events: [] } }; writeClockClips();
    localStorage.setItem('murf-playlist-library', JSON.stringify({ 'NEW list': { rowCount: 3 } }));
    state.sequencer.bands[0].pulses = [0, 24];
  });
  await t.page.setInputFiles('#projectFile', file);
  await t.sleep(200);
  const r = await t.eval(() => {
    const lib = JSON.parse(localStorage.getItem('murf-pattern-library') || '{}');
    return {
      status: document.getElementById('status').textContent,
      patterns: Object.keys(lib).sort(),
      oldHex: lib['Old pattern'] && lib['Old pattern'].hex,
      backupHex: (lib['Old pattern (before load)'] || {}).hex,
      rows: Object.keys(JSON.parse(localStorage.getItem('murf-rows') || '{}')).sort(),
      clips: Object.keys(state.clock.clips).sort(),
      lists: Object.keys(JSON.parse(localStorage.getItem('murf-playlist-library') || '{}')).sort(),
      rowCount: state.playlist.rowCount,
      autoSend: state.autoSend,
      pulses: state.sequencer.bands[0].pulses,
      sent: window.__sent.length,
    };
  });
  t.eq('nothing sent to the MuRF on load', r.sent, 0);
  t.check('status says merged', /merged/.test(r.status), r.status);
  t.eq('pattern library: both sets kept, clash backed up', r.patterns, ['NEW since save', 'Old pattern', 'Old pattern (before load)']);
  t.eq('project wins a name clash; yours kept as (before load)', [r.oldHex, r.backupHex], ['00', '99']);
  t.eq('rows merged', r.rows, ['new row', 'old row']);
  t.eq('clips merged', r.clips, ['NEW clip', 'Old clip']);
  t.eq('saved lists merged', r.lists, ['NEW list', 'Old list']);
  t.eq('playlist comes from the project', r.rowCount, 2);
  t.eq('Auto Send is not loaded', r.autoSend, false);
  t.eq('Sequencer grid untouched', r.pulses, [0, 24]);
  await exports.runVersions(t);
};

// Project versions: old/unversioned files load quietly, newer ones say so.
exports.runVersions = async (t) => {
  const load = async (obj) => {
    const f = path.join(os.tmpdir(), 'murf-test-version.json');
    fs.writeFileSync(f, JSON.stringify(obj));
    await t.page.setInputFiles('#projectFile', f);
    await t.sleep(200);
    return t.status();
  };
  const base = { pattern: { slot: 7, lfo: 0, bands: Array.from({ length: 8 }, () => ({ length: 4, steps: [1] })) } };
  t.check('no version: loads without a warning', !/newer/.test(await load({ ...base })));
  t.check('version 1: loads without a warning', !/newer/.test(await load({ ...base, v: 1 })));
  t.check('current version: loads without a warning', !/newer/.test(await load({ ...base, v: 2 })));
  t.check('newer version: says so', /newer version/.test(await load({ ...base, v: 99 })));
  t.eq('a saved project is stamped with the current version', await t.eval(() => collectProject().v), 2);
};
