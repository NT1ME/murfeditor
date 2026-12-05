// Persistence: every localStorage key and every read/write lives here.
//
// Reads never throw: missing or corrupt data gives the fallback you pass.
// Writes never throw either; a failed save (storage full, blocked, private
// window) is reported in the status bar instead of silently losing work.
// Key names carry a version suffix where the stored shape may change.

import { setStatus } from './midi-io.js';


export const SESSION_KEY = 'murf-session-v27';          // last pattern, channel, port
export const LIBRARY_KEY = 'murf-pattern-library';      // named patterns
export const ROWS_KEY = 'murf-rows';                    // named single-band rows
export const CLIPS_KEY = 'murf-clips';                  // recorded clips
export const DIGITS_KEY = 'murf-digits';                // per-tab number-key maps
export const PLAYLIST_KEY = 'murf-playlist-library';    // saved playlists / chains
export const MIDI_ROLES_KEY = 'murf-midi-roles-v1';     // Track/Sync/Remote per port
export const REMOTE_MAP_KEY = 'murf-remote-map-v1';     // Map External bindings
export const MIDI_MAP_LIBRARY_KEY = 'murf-midi-map-library-v1'; // named mapping presets

export function storageRead(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return fallback;
    const value = JSON.parse(raw);
    return value == null ? fallback : value;
  } catch (e) {
    console.warn('Could not read "' + key + '" from storage; using defaults.', e);
    return fallback;
  }
}

export function storageWrite(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    console.warn('Could not save "' + key + '"', e);
    setStatus('Could not save to this browser (storage full or blocked) — export a project to keep your work');
    return false;
  }
}
