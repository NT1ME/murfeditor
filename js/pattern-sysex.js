// Building the pattern SysEx dump.

// ---------- SysEx Pattern Generator (proven format) ----------

import { state } from './state.js';
import { setStatus } from './midi-io.js';
import { sendSysex } from './output.js';

export function buildPatternSysex() {
  // Header: 0081NN
  const slot = state.pattern.slot; // 1-24
  const nn = slot.toString(16).toUpperCase().padStart(2, '0');
  let payload = '0081' + nn;

  const lfoHex = state.pattern.lfo.toString(16).toUpperCase().padStart(2, '0');

  // SysEx band order is reversed (UI Band 8 first)
  for (let ui = 7; ui >= 0; ui--) {
    const band = state.pattern.bands[ui];
    const bytes = new Array(8).fill(0);
    for (const step of band.steps) {
      if (step >= 1 && step <= 64) {
        const idx = step - 1;
        bytes[Math.floor(idx / 8)] |= (1 << (idx % 8));
      }
    }
    const hexSteps = bytes.map(b => b.toString(16).toUpperCase().padStart(2, '0')).join('');
    const data = hexSteps + '0'.repeat(12);
    const ll = band.length.toString(16).toUpperCase().padStart(2, '0');
    const field = data + ll + lfoHex;
    if (field.length !== 32) throw new Error('Band field length ' + field.length);
    payload += field;
  }

  if (payload.length !== 262) throw new Error('Payload length ' + payload.length);

  // Convert ASCII payload to bytes and frame
  const msg = [0xF0, 0x04, 0x0A, 0x05];
  for (let i = 0; i < payload.length; i++) {
    msg.push(payload.charCodeAt(i));
  }
  msg.push(0xF7);
  return new Uint8Array(msg);
}

export function sendCurrentPattern() {
  try {
    const syx = buildPatternSysex();
    sendSysex(syx);
  } catch (e) {
    setStatus('SysEx build error: ' + e.message);
  }
}

export function maybeAutoSend() {
  if (state.autoSend) sendCurrentPattern();
}
