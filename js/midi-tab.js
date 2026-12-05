// MIDI tab rendering: ports, roles, mappings table.

import { persistSession, state } from './state.js';
import { selectPort, setStatus } from './midi-io.js';
import { ensurePortRoles, refreshMidiMapLibrarySelect, saveMidiRoles, saveRemoteMappings } from './map-external.js';
import { setClockSource } from './external-clock.js';


export function renderMidiTab() {
  if (!state.midiAccess) {
    const msg = '<div class="midi-port-empty">MIDI not available yet — Web MIDI failed, was denied, or hasn\'t finished asking permission. Try Refresh in the header MIDI cluster.</div>';
    const inEl = document.getElementById('midiInputPorts');
    const outEl = document.getElementById('midiOutputPorts');
    if (inEl) inEl.innerHTML = msg;
    if (outEl) outEl.innerHTML = msg;
    renderMappingsTable();
    return;
  }
  const inWrap = document.getElementById('midiInputPorts');
  if (inWrap) {
    inWrap.innerHTML = '';
    for (const inp of state.midiAccess.inputs.values()) {
      const roles = ensurePortRoles(state.midiInputRoles, inp.id);
      const row = document.createElement('div');
      row.className = 'midi-port-row';
      row.innerHTML =
        '<span class="midi-port-name">' + inp.name + '</span>' +
        '<label class="midi-role-chk" title="Enables this port for Map External - Mute/Trigger/Sustain notes pass straight through to Keyboard/Stack, and its CC/notes become learnable"><input type="checkbox" data-role="track"' + (roles.track ? ' checked' : '') + '> Track</label>' +
        '<label class="midi-role-chk" title="Follow this port\'s incoming MIDI Clock/Start/Continue/Stop as the app\'s own clock source, instead of its internal free-running timer"><input type="checkbox" data-role="sync"' + (roles.sync ? ' checked' : '') + '> Sync</label>' +
        '<label class="midi-role-chk" title="Not required for mapping - mapping and note passthrough are controlled by Track. Reserved for future two-way control-surface use"><input type="checkbox" disabled> Remote</label>';
      row.querySelector('[data-role="track"]').addEventListener('change', (ev) => {
        roles.track = ev.target.checked;
        saveMidiRoles();
        setStatus((roles.track ? 'Listening to ' : 'Stopped listening to ') + inp.name + ' for external mappings');
      });
      row.querySelector('[data-role="sync"]').addEventListener('change', (ev) => {
        roles.sync = ev.target.checked;
        saveMidiRoles();
        const anySync = Object.values(state.midiInputRoles).some(r => r && r.sync);
        setClockSource(anySync ? 'external' : 'internal');
        setStatus((roles.sync ? 'Following external clock from ' : 'Stopped following ') + inp.name);
      });
      inWrap.appendChild(row);
    }
    if (!state.midiAccess.inputs.size) inWrap.innerHTML = '<div class="midi-port-empty">No MIDI input ports detected.</div>';
  }
  const outWrap = document.getElementById('midiOutputPorts');
  if (outWrap) {
    outWrap.innerHTML = '';
    for (const out of state.midiAccess.outputs.values()) {
      const roles = ensurePortRoles(state.midiOutputRoles, out.id);
      const isPrimary = !!(state.output && state.output.id === out.id);
      const row = document.createElement('div');
      row.className = 'midi-port-row';
      row.innerHTML =
        '<span class="midi-port-name">' + out.name + '</span>' +
        '<label class="midi-role-chk" title="This port receives patterns, Program Change, CC, and clock/transport from the app"><input type="checkbox" data-role="track"' + (isPrimary ? ' checked' : '') + '> Track</label>' +
        '<label class="midi-role-chk" title="Independent clock-only routing isn\'t built yet - Sync currently follows Track. See Roadmap: multi-destination clock output."><input type="checkbox" disabled' + (isPrimary ? ' checked' : '') + '> Sync</label>' +
        '<label class="midi-role-chk" title="Send LED ring / button color feedback to this port for any control mapped via Map External"><input type="checkbox" data-role="remote"' + (roles.remote ? ' checked' : '') + '> Remote</label>';
      row.querySelector('[data-role="track"]').addEventListener('change', (ev) => {
        if (ev.target.checked) {
          selectPort(out.id);
          const sel = document.getElementById('midiPort');
          if (sel) sel.value = out.id;
          persistSession();
          renderMidiTab();
        } else {
          ev.target.checked = true;
        }
      });
      row.querySelector('[data-role="remote"]').addEventListener('change', (ev) => {
        roles.remote = ev.target.checked;
        saveMidiRoles();
        setStatus((roles.remote ? 'Sending feedback to ' : 'Stopped feedback to ') + out.name);
      });
      outWrap.appendChild(row);
    }
    if (!state.midiAccess.outputs.size) outWrap.innerHTML = '<div class="midi-port-empty">No MIDI output ports detected.</div>';
  }
  renderMappingsTable();
  refreshMidiMapLibrarySelect();
}

export function renderMappingsTable() {
  const wrap = document.getElementById('midiMappingsList');
  if (!wrap) return;
  const keys = Object.keys(state.remoteMappings);
  if (!keys.length) {
    wrap.innerHTML = '<div class="midi-port-empty">No external mappings yet. Click "Map External" in the header, then click a slider or button.</div>';
    return;
  }
  wrap.innerHTML = '';
  keys.forEach(key => {
    const m = state.remoteMappings[key];
    const src = m.portName + ' · ' + (m.type === 'cc' ? 'CC' + m.number : 'Note' + m.number) + ' ch' + m.channel;
    let modeHtml;
    if (m.kind === 'slider') {
      modeHtml =
        '<select data-mode-key="' + key + '">' +
          '<option value="absolute"' + (m.mode === 'absolute' ? ' selected' : '') + '>Absolute</option>' +
          '<option value="relative"' + (m.mode === 'relative' ? ' selected' : '') + '>Relative</option>' +
        '</select>' +
        '<input type="number" min="1" max="20" value="' + (m.step || 1) + '" data-step-key="' + key + '" style="width:44px"' + (m.mode !== 'relative' ? ' hidden' : '') + '>';
    } else {
      modeHtml = '<span class="midi-map-kind">' + (m.kind === 'toggle' ? 'Toggle' : m.kind === 'division' ? 'Division (value picks it)' : 'Momentary') + '</span>';
    }
    const row = document.createElement('div');
    row.className = 'midi-map-row';
    row.innerHTML =
      '<span class="midi-map-control">' + m.control + '</span>' +
      '<span class="midi-map-src">' + src + '</span>' +
      '<span class="midi-map-mode">' + modeHtml + '</span>' +
      '<button type="button" class="midi-map-clear" data-clear-key="' + key + '">Clear</button>';
    wrap.appendChild(row);
  });
  wrap.querySelectorAll('[data-mode-key]').forEach(sel => {
    sel.addEventListener('change', () => {
      const m = state.remoteMappings[sel.dataset.modeKey];
      if (!m) return;
      m.mode = sel.value;
      saveRemoteMappings();
      renderMappingsTable();
    });
  });
  wrap.querySelectorAll('[data-step-key]').forEach(inp => {
    inp.addEventListener('change', () => {
      const m = state.remoteMappings[inp.dataset.stepKey];
      if (!m) return;
      m.step = Math.max(1, Math.min(20, parseInt(inp.value, 10) || 1));
      saveRemoteMappings();
    });
  });
  wrap.querySelectorAll('[data-clear-key]').forEach(btn => {
    btn.addEventListener('click', () => {
      delete state.remoteMappings[btn.dataset.clearKey];
      saveRemoteMappings();
      renderMappingsTable();
      setStatus('Mapping cleared');
    });
  });
}
