// combo.js — Combo Dagang (the trader's combo). Every scoring hit within
// four seconds of the last one raises the multiplier, up to x10. Let the
// ball drain, or go quiet too long, and the market forgets you.
export function createCombo(onMilestone) {
  const c = { count: 0, best: 0, timer: 0, window: 4 };
  c.multiplier = () => Math.min(10, 1 + Math.floor(c.count / 2));
  c.hit = () => {
    c.count += 1;
    c.timer = c.window;
    c.best = Math.max(c.best, c.count);
    if (c.count === 6 || c.count === 12 || c.count === 18) onMilestone(c.count, c.multiplier());
    return c.multiplier();
  };
  c.update = (dt) => {
    if (c.count === 0) return;
    c.timer -= dt;
    if (c.timer <= 0) c.count = 0;
  };
  c.break = () => { c.count = 0; c.timer = 0; };
  c.fraction = () => (c.count === 0 ? 0 : Math.max(0, c.timer / c.window));
  return c;
}
