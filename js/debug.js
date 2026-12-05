// Puts every module's exports on window, read-only, so you can inspect or tweak
// the app from the browser console (e.g. state.clock.haltSettleMs = 12000 changes
// the live setting, because state is an object) and so the headless tests can
// drive it. Assigning window.x does not change the app's own variables.

import * as storage from './storage.js';
import * as constants from './constants.js';
import * as timers from './timers.js';
import * as state from './state.js';
import * as midi_io from './midi-io.js';
import * as midi_log from './midi-log.js';
import * as map_external from './map-external.js';
import * as external_clock from './external-clock.js';
import * as midi_tab from './midi-tab.js';
import * as output from './output.js';
import * as pattern_sysex from './pattern-sysex.js';
import * as pattern_grid from './pattern-grid.js';
import * as main_controls from './main-controls.js';
import * as pattern_toolbar from './pattern-toolbar.js';
import * as performance from './performance.js';
import * as library from './library.js';
import * as tabs_and_focus from './tabs-and-focus.js';
import * as help_and_hints from './help-and-hints.js';
import * as clock from './clock.js';
import * as project from './project.js';
import * as shortcuts from './shortcuts.js';
import * as playlist from './playlist.js';
import * as sequencer from './sequencer.js';
import * as playlist_init from './playlist-init.js';
import * as version from './version.js';
import * as boot from './boot.js';

const modules = { storage, constants, timers, state, midi_io, midi_log, map_external, external_clock, midi_tab, output, pattern_sysex, pattern_grid, main_controls, pattern_toolbar, performance, library, tabs_and_focus, help_and_hints, clock, project, shortcuts, playlist, sequencer, playlist_init, version, boot };

export function exposeForDebugging() {
  for (const ns of Object.values(modules)) {
    for (const name of Object.keys(ns)) {
      if (name in window) continue; // never shadow a browser built-in
      Object.defineProperty(window, name, { get: () => ns[name], configurable: true });
    }
  }
}
