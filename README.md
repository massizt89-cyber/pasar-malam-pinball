# Pasar Malam Pinball

A 3D pinball table set in an Indonesian night market. Light the five food
stalls — SATE, BAKSO, ES CAMPUR, JAGUNG and KOPI — run three trader
missions, wake the Night Crowd, and hit the Golden Stall jackpot while
three balls fly.

![The table](screenshots/1-cover.jpg)

## The table, counted

- **21 targets** — 3 Lampion Bumpers, 5 stall targets, 3 lantern drop
  targets, 2 Stall Ramps, 6 lanes, 2 flippers.
- **6 lanes** — 3 top rollover lanes (one is the skill shot), 2 inlanes,
  the launch lane.
- **5 stalls** — each booth lights when its target is hit; all five lit
  wakes the Golden Stall and starts Stall Multiball.
- **3 missions** — Sate Rush, Lantern Parade, Golden Night: three named
  shots each, in order, shown as a live checklist.
- **3 multiballs** — light all 5 stalls, finish all 3 missions, or build
  a x10 Combo Dagang.
- **1 Golden Stall** — the centre medallion; jackpot 250,000 while lit.

Plus: Combo Dagang multiplier to x10, a Night Crowd meter that pays a
crowd bonus and throws extra balls, skill shots, ball save, slingshots,
nudge, synthesised gamelan-and-crowd audio, and a final statistics card.

## How to play

- **Space** hold + release — launch (aim for the lit skill-shot lane);
  Space or Enter also starts a game from the title card
- **Z / ←** — left flipper · **/ / →** — right flipper
- **A / D** — nudge the table · **M** — sound on/off
- **Click or tap a side** — flip that side; press and release to launch

![Multiball](screenshots/3-multiball.jpg)

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. No build step and no
network needed: every library is vendored under `game/vendor/`, the stall
model is `game/assets/stall.glb`, and all sound is synthesised.

## About this game

Pasar Malam Pinball was built as an entry for the make.fun "Make the best
pinball game" bounty. It finished on 11 December 2026 in 148th place out
of 201 entries, with a score of 419,623, and earned $0 from the main prize.

This repository archives the exact version that was judged in the final —
the version the owner chose to submit — minus the competition's own
tooling and paperwork. A later local experiment exists but was not the
judged entry, so it is deliberately not what is archived here, and no
feature of it is claimed above.

## How it is built

Three.js renders the 3D table; Rapier runs the physics — kinematic
flippers, kicking bumpers, sensor lanes; GSAP drives banners and score
counting; three.quarks throws the sparks. Source is split one job per file
under `game/src/`: `physics.js`, `table.js`, `bumpers.js`, `ramps.js`,
`targets.js`, `combo.js`, `crowd.js`, `missions.js`, `multiball.js`,
`render.js`, `audio.js`, `shots.js`, `main.js`. Libraries live minified
under `game/vendor/` and load through an import map.

## License

The game's own code and assets are MIT — see `LICENSE`. The vendored
libraries keep their own licenses: Three.js and three.quarks are MIT,
Rapier is Apache-2.0, and GSAP is **not** MIT — it is under GreenSock's
standard "no charge" license. Full texts and notices are in
`THIRD_PARTY_NOTICES.md`.
