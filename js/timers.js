// Pending MIDI work that must be called off together.
// (Classic script: shares one global scope with the other js/*.js files; load order is in index.html.)
//
// Some actions finish later, on a timer: the Set chain sequence, the SysEx dump
// queue, and the Program Change + pattern dump at the end of Send state. If the
// MuRF is halted while one of those is waiting, the late Program Change or SysEx
// lands on a halted MuRF, which wedges its MIDI input. So those timers belong to
// a job group, and anything that halts (haltPattern) or loads a project cancels
// every group at once. Each group says how to tidy up after itself (clear its
// "busy" flag) when cancelled.
//
// Not everything goes through here on purpose: note-offs must always go out, and
// button flashes and focus tweaks are harmless, so those stay plain setTimeout.

const jobGroups = [];

function createJobGroup(name, onCancel) {
  const timers = new Set();
  const group = {
    name,
    get pending() { return timers.size > 0; },
    later(fn, ms) {
      const id = setTimeout(() => { timers.delete(id); fn(); }, ms);
      timers.add(id);
      return id;
    },
    cancel() {
      if (!timers.size) return false;
      timers.forEach((id) => clearTimeout(id));
      timers.clear();
      if (onCancel) onCancel();
      return true;
    },
  };
  jobGroups.push(group);
  return group;
}

// Cancels every pending job; returns the names of the groups that had work waiting.
function cancelPendingJobs() {
  return jobGroups.filter((g) => g.cancel()).map((g) => g.name);
}
