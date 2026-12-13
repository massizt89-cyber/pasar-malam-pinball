// crowd.js — Night Crowd. The pasar malam crowd is a meter: combos and
// jackpots make it roar, quiet play lets it drift back to the food stalls.
// A roaring crowd (80+) pays a crowd bonus on every score; a full crowd
// (100) throws an extra ball into the night.
export function createCrowd(onFull) {
  const c = { level: 18, peak: 18, fulls: 0 };
  c.cheer = (amount) => {
    c.level = Math.min(100, c.level + amount);
    c.peak = Math.max(c.peak, c.level);
    if (c.level >= 100) { c.fulls += 1; c.level = 55; onFull(); }
  };
  c.update = (dt) => { c.level = Math.max(8, c.level - dt * 2.1); };
  c.bonusRate = () => (c.level >= 80 ? 0.5 : c.level >= 55 ? 0.25 : 0);
  c.mood = () => (c.level >= 80 ? 'ROARING' : c.level >= 55 ? 'buzzing' : c.level >= 30 ? 'gathering' : 'quiet');
  return c;
}
