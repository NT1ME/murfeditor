// Entry point. Importing a module runs it once; the order below is the order the
// files were written to load in. Nothing starts until boot() at the end.

import './storage.js';
import './constants.js';
import './timers.js';
import './state.js';
import './midi-io.js';
import './midi-log.js';
import './map-external.js';
import './external-clock.js';
import './midi-tab.js';
import './output.js';
import './pattern-sysex.js';
import './pattern-grid.js';
import './main-controls.js';
import './pattern-toolbar.js';
import './performance.js';
import './library.js';
import './tabs-and-focus.js';
import './help-and-hints.js';
import './clock.js';
import './project.js';
import './shortcuts.js';
import './playlist.js';
import './sequencer.js';
import './playlist-init.js';
import './version.js';
import { boot } from './boot.js';
import { exposeForDebugging } from './debug.js';

exposeForDebugging();
boot();
