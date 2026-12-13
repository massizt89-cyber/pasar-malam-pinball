// shots.js — deterministic screenshot staging. ?shot=cover|play|multiball|end
// puts the real game into a named moment — same table, same HUD, same
// physics bodies — so the four screenshots are honest renders of play:
// a lit cover moment, a combo shot at the ramp, three-ball jackpot chaos,
// and the final statistics card.
export const SHOTS = {
  cover: {
    score: 847250, combo: 12, crowd: 84, ball: 2,
    stallsLit: ['stall-sate', 'stall-bakso', 'stall-es', 'stall-jagung', 'stall-kopi'],
    missionIndex: 1, missionStep: 2, skillShots: 1,
    balls: [{ x: 1.25, y: 2.15, vx: 2.4, vy: 5.2 }],
    flipper: 'left', banner: ['GOLDEN STALL LIT!', 'Hit the centre stall — JACKPOT 250,000'],
    toast: 'Combo x7 · Night Crowd ROARING',
  },
  play: {
    score: 412600, combo: 7, crowd: 63, ball: 1,
    stallsLit: ['stall-sate', 'stall-es', 'stall-kopi'],
    missionIndex: 0, missionStep: 1, skillShots: 1,
    balls: [{ x: 2.15, y: 1.35, vx: 1.1, vy: 6.4 }],
    flipper: 'right', banner: null,
    toast: 'Right Stall Ramp — 20,000 x4',
  },
  multiball: {
    score: 1284750, combo: 16, crowd: 96, ball: 3,
    stallsLit: ['stall-sate', 'stall-bakso', 'stall-es', 'stall-jagung', 'stall-kopi'],
    missionIndex: 2, missionStep: 1, skillShots: 2,
    balls: [
      { x: -1.7, y: 2.4, vx: -2.2, vy: 3.4 },
      { x: 0.4, y: 0.95, vx: 3.1, vy: -1.6 },
      { x: 1.85, y: -2.6, vx: -1.4, vy: 5.8 },
    ],
    flipper: 'right', banner: ['MULTIBALL!', 'Three balls — GOLDEN STALL jackpot lit'],
    toast: 'Stall Multiball · crowd ROARING',
    multiball: 'stall',
  },
  end: {
    score: 1642900, combo: 0, crowd: 71, ball: 3,
    stallsLit: ['stall-sate', 'stall-bakso', 'stall-jagung'],
    missionIndex: 2, missionStep: 0, missionsDone: 3, skillShots: 2,
    balls: [], flipper: null, banner: null, toast: null,
    stats: {
      bestCombo: 18, missionsDone: 3, stallsLit: 15, multiballs: 2,
      jackpots: 1, ramps: 7, ballsPlayed: 4, crowdPeak: 100,
    },
  },
};

export function shotFromUrl() {
  const name = new URLSearchParams(location.search).get('shot');
  return name && SHOTS[name] ? name : null;
}
