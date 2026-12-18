// Two-finger swipe on the sidebar: one swipe = one Space, however strong it is.
// After a switch the rest of the swipe is ignored: the fingers still moving, then the momentum, up to a second
// or more. While Chrome is busy switching tabs, wheel events arrive late and merged into one big one, so neither
// "a pause" nor "a bigger delta" alone means a new swipe. Speed (distance ÷ time, by the events' own clock) does:
// momentum only slows down, so a new swipe is one that turns around, or speeds up several events in a row.
const DISTANCE = 60;      // px of sideways travel that make a swipe
const SETTLE = 200;       // ms after a switch in which the same direction never counts as a new swipe
const PAUSE = 150;        // ms without events: the fingers may have left…
const LONG_PAUSE = 500;   // …and after this they surely have

export function createSwipe() {
  let acc = 0, locked = false, lockedAt = 0, lockDir = 0, lastT = -Infinity, peak = 0, slowest = Infinity, rising = 0;
  const unlock = () => { locked = false; acc = 0; rising = 0; };
  /** One wheel event (sideways distance, its time in ms) → -1 / 1 when a swipe is complete, else 0. */
  return (dx, t) => {
    if (!dx) return 0;
    const gap = t - lastT, abs = Math.abs(dx), dir = Math.sign(dx);
    lastT = t;
    if (locked) {
      const speed = abs / Math.max(8, gap);
      if (gap > LONG_PAUSE) unlock();
      else if (dir !== lockDir) { if (abs >= 3) unlock(); else return 0; }
      // A new swipe starts slowly; a merged leftover of the old one comes with a big delta.
      else if (gap > PAUSE && abs <= 10 && t - lockedAt > SETTLE) unlock();
      else {
        // The fingers still speed up for a while after the switch: look for a rise only after the slowdown.
        peak = Math.max(peak, speed);
        if (slowest === Infinity && speed > peak * 0.6) return 0;
        rising = abs >= 4 && speed > slowest * 1.5 + 0.15 ? rising + 1 : 0;
        slowest = Math.min(slowest, speed);
        if (rising < 3 || t - lockedAt < SETTLE) return 0;
        unlock();
      }
    } else if (gap > PAUSE) acc = 0;
    if (acc && dir !== Math.sign(acc)) acc = 0;
    acc += dx;
    if (Math.abs(acc) < DISTANCE) return 0;
    locked = true; lockedAt = t; lockDir = dir; peak = 0; slowest = Infinity; rising = 0; acc = 0;
    return dir;
  };
}
