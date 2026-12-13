// missions.js — 3 Misi Dagang (trader missions). Each mission is a run of
// three named shots in order, shown as a checklist on the right panel.
// Finishing one pays a bonus and opens the next; finishing all three is one
// of the three roads into multiball.
export const MISSIONS = [
  {
    name: 'Sate Rush',
    bonus: 150000,
    steps: [
      { id: 'stall-sate', label: 'Hit the SATE stall' },
      { id: 'ramp-left', label: 'Ride the left Stall Ramp' },
      { id: 'bumper', label: 'Bounce any Lampion Bumper' },
    ],
  },
  {
    name: 'Lantern Parade',
    bonus: 250000,
    steps: [
      { id: 'drop', label: 'Drop a lantern target' },
      { id: 'lane-top', label: 'Roll a top lane' },
      { id: 'stall-kopi', label: 'Hit the KOPI stall' },
    ],
  },
  {
    name: 'Golden Night',
    bonus: 400000,
    steps: [
      { id: 'ramp-right', label: 'Ride the right Stall Ramp' },
      { id: 'stall-bakso', label: 'Hit the BAKSO stall' },
      { id: 'lane-in', label: 'Feed an inlane' },
    ],
  },
];

export function createMissions(onComplete, onAllDone) {
  const m = { index: 0, step: 0, done: 0 };
  m.current = () => MISSIONS[Math.min(m.index, MISSIONS.length - 1)];
  m.finished = () => m.done >= MISSIONS.length;
  // A hit counts when its feature id matches the wanted step, where a step
  // id like "bumper" matches any "bumper-0/1/2" hit.
  m.hit = (featureId) => {
    if (m.finished()) return false;
    const want = m.current().steps[m.step].id;
    if (featureId !== want && !featureId.startsWith(want + '-')) return false;
    m.step += 1;
    if (m.step >= m.current().steps.length) {
      const finishedMission = m.current();
      m.done += 1; m.index += 1; m.step = 0;
      onComplete(finishedMission);
      if (m.finished()) onAllDone();
    }
    return true;
  };
  m.reset = () => { m.index = 0; m.step = 0; m.done = 0; };
  return m;
}
