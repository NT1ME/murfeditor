// Main tab controls (sliders, toggles, one-shots).

// ---------- Main tab controls ----------

import { state } from './state.js';
import { midiSend, setStatus } from './midi-io.js';
import { sendMappingFeedback } from './map-external.js';
import { sendCC, sendPC, updatePlayheads } from './output.js';
import { flashBtn } from './performance.js';
import { toggleMidiValue } from './library.js';
import { recordEvent, updateClockReadout } from './clock.js';

function initProgramAndChannel() {
  // Program change list
  const pc = document.getElementById('pcPattern');
  pc.innerHTML = '';
  for (let i = 1; i <= 24; i++) {
    const opt = document.createElement('option');
    opt.value = i - 1; // PC 0-23
    opt.textContent = 'Pattern ' + i + (i <= 12 ? ' (Bass)' : ' (Mids)');
    pc.appendChild(opt);
  }
  pc.addEventListener('change', () => {
    sendPC(parseInt(pc.value, 10));
    setStatus('Program Change ' + (parseInt(pc.value, 10) + 1));
  });

  document.getElementById('midiChannel').addEventListener('change', (e) => {
    state.channel = parseInt(e.target.value, 10);
    // Also tell the MuRF via CC102
    // CC102 is special: received on any channel, value 1-16 sets channel
    midiSend([0xB0, 102, state.channel]); // channel 1 as the vehicle
    setStatus('MIDI channel set to ' + state.channel);
  });
}

function initMainSliders() {
  function bindSliderPair(sl, inp) {
    if (!sl || !inp) return;
    sl.dataset.sent = String(sl.value);
    sl.addEventListener('input', () => {
      inp.value = sl.value;
      const v = parseInt(sl.value, 10);
      if (String(v) === sl.dataset.sent) return;
      sl.dataset.sent = String(v);
      sendCC(parseInt(sl.dataset.cc, 10), v);
      if (sl.id) sendMappingFeedback(sl.id, v);
    });
    const applyNum = () => {
      let v = parseInt(inp.value, 10);
      if (isNaN(v)) v = 0;
      v = Math.max(0, Math.min(127, v));
      inp.value = v;
      sl.value = v;
      if (String(v) === sl.dataset.sent) return;
      sl.dataset.sent = String(v);
      sendCC(parseInt(sl.dataset.cc, 10), v);
      if (sl.id) sendMappingFeedback(sl.id, v);
    };
    inp.addEventListener('focus', () => inp.select());
    inp.addEventListener('change', applyNum);
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); applyNum(); inp.select(); }
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        const d = e.key === 'ArrowUp' ? 1 : -1;
        inp.value = Math.max(0, Math.min(127, (parseInt(inp.value, 10) || 0) + d));
        applyNum();
        inp.select();
      }
    });
  }

  document.querySelectorAll('.control').forEach(box => {
    bindSliderPair(box.querySelector('.cc-slider'), box.querySelector('.value-input'));
  });

  // Filter levels CC20-27 with bass/mids frequencies
  const FILTER_FREQ = [
    ['110 Hz', '200 Hz'],
    ['160 Hz', '300 Hz'],
    ['240 Hz', '450 Hz'],
    ['350 Hz', '675 Hz'],
    ['525 Hz', '1 kHz'],
    ['775 Hz', '1.5 kHz'],
    ['1.2 kHz', '2.2 kHz'],
    ['1.8 kHz', '3.4 kHz']
  ];
  const fl = document.getElementById('filterLevels');
  for (let i = 0; i < 8; i++) {
    const div = document.createElement('div');
    div.className = 'control';
    div.style.flex = '1';
    div.innerHTML = `<label>B ${FILTER_FREQ[i][0]}<br>M ${FILTER_FREQ[i][1]}</label>
      <input type="range" min="0" max="127" value="0" data-cc="${20 + i}" class="cc-slider" id="slider-cc-${20 + i}" />
      <input type="number" class="value-input" min="0" max="127" value="0" />`;
    fl.appendChild(div);
    bindSliderPair(div.querySelector('.cc-slider'), div.querySelector('.value-input'));
  }
}

function initMainToggles() {
  // Toggles
  document.querySelectorAll('.toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      btn.classList.toggle('on');
      const cc = parseInt(btn.dataset.cc, 10);
      const on = btn.classList.contains('on');
      const val = toggleMidiValue(cc, on);
      sendCC(cc, val);
      if (btn.id) sendMappingFeedback(btn.id, on ? 127 : 0);
      if (cc === 89) state.clock.armed = on;
      if ([68, 85, 86, 87, 89].includes(cc)) recordEvent({ kind: 'cc', cc: cc, val: val });
      setStatus('CC' + cc + ' = ' + (on ? 'ON' : 'OFF'));
      updateClockReadout();
    });
  });
}

function initMainReset() {
  document.getElementById('btnPatternReset').addEventListener('click', () => {
    sendCC(90, 127);
    state.clock.seqStep = 0;
    flashBtn('btnPatternReset');
    setStatus('Pattern Reset (CC90)');
    updatePlayheads();
  });
}

export function initMainControls() {
  initProgramAndChannel();
  initMainSliders();
  initMainToggles();
  initMainReset();
}
