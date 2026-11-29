// Playlist clips repeat to fill their row, and release held notes at the end.
exports.run = async (t) => {
  const run = (clip, rowBars, ms) => t.eval(([clip, rowBars, ms]) => new Promise((resolve) => {
    localStorage.clear();
    const sent = [];
    state.output = { send: (b) => sent.push(Array.from(b)) };
    state.clock.bpm = 300;
    state.clock.clips = { X: clip };
    const p = state.playlist;
    p.clipCount = 1; p.clipRows[0] = { name: 'X', bars: rowBars }; p.clipArmed = true; p.clipPlayMode = 'once'; p.clipHeld = []; p.clipFiredRow = undefined;
    renderPlaylist();
    clockPlay(true);
    setTimeout(() => {
      const ons = sent.filter((b) => b[0] === 0x90 && b[1] === 48).length;
      const offs = sent.filter((b) => b[0] === 0x80 && b[1] === 48).length;
      clockStopDevice();
      resolve({ ons, offs, held: p.clipHeld.length });
    }, ms);
  }), [clip, rowBars, ms]);
  const note = (t0, t1) => [{ t: t0, kind: 'on', note: 48, vel: 100 }, { t: t1, kind: 'off', note: 48 }];

  t.eq('1-bar fixed clip in a 2-bar row plays twice', await run({ bpm: 300, bars: 1, events: note(10, 20) }, 2, 1900), { ons: 2, offs: 2, held: 0 });
  t.eq('2-bar fixed clip in a 3-bar row: last pass cut mid-note, released', await run({ bpm: 300, bars: 2, events: note(10, 150) }, 3, 2900), { ons: 2, offs: 2, held: 0 });
  t.eq('free-length clip ending at 1 bar... 2-bar row, loop = 2 bars', await run({ bpm: 300, bars: 0, events: note(10, 96) }, 2, 1900), { ons: 1, offs: 1, held: 0 });
  t.eq('free-length clip, loop = 1 bar, 3-bar row', await run({ bpm: 300, bars: 0, events: note(10, 60) }, 3, 2900), { ons: 3, offs: 3, held: 0 });
};
