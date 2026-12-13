// multiball.js — 3 Multiballs + the Golden Stall. Three different roads in:
// light all five stalls, finish all three missions, or build a x10 combo.
// Each throws two extra balls onto the table. While the stalls are all lit
// the Golden Stall in the centre glows: hit it for the jackpot.
export function createMultiball(ctx) {
  const mb = {
    active: false,
    earned: { stall: false, mission: false, combo: false },
    count: 0,
    jackpots: 0,
  };
  mb.start = (kind) => {
    if (mb.active) { ctx.addScore(50000, 'MULTIBALL HELD'); return; }
    mb.active = true;
    mb.earned[kind] = true;
    mb.count += 1;
    ctx.banner('MULTIBALL!', {
      stall: 'All five stalls lit — three balls!',
      mission: 'All three missions done — three balls!',
      combo: 'Combo x10 — three balls!',
    }[kind]);
    ctx.audio.multiball();
    ctx.crowd.cheer(30);
    ctx.launchExtraBall(-2.4, 4.6, 2.5, -1);
    ctx.launchExtraBall(2.2, 4.6, -2.5, -1);
    ctx.refreshPanels();
  };
  mb.ballDrained = (ballsLeft) => {
    if (mb.active && ballsLeft <= 1) {
      mb.active = false;
      ctx.toast('Multiball over — one ball left');
      ctx.refreshPanels();
    }
  };
  mb.jackpot = () => {
    mb.jackpots += 1;
    ctx.banner('GOLDEN STALL!', 'JACKPOT 250,000');
    ctx.audio.jackpot();
    ctx.crowd.cheer(35);
    ctx.burst(0, 0.35, 0xffd700, 2.2);
  };
  return mb;
}
