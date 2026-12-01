# zero-eden

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/GAD2412/zero-eden/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/GAD2412/zero-eden/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**ZERO EDEN — Age of Mutation.** The world mutates: evolve or perish. A top-down survival game where
contaminated land breeds stronger beasts, beasts gather into tides, and tides walk the map into
settlements, yours or your rivals'. Gather, craft, build a fortress, trade and ally, research, and
end it by killing the Genesis Titan in the Dead Zone. Runs offline in desktop Chrome, no libraries.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8123 in Chrome.

## Play

| Key | Action |
|---|---|
| WASD, Shift | Move, run (loud, drains stamina) |
| Mouse, click or Space | Aim, attack or gather |
| E | Pick up, fill water, eat from stores |
| 1-8 | Use hotbar item |
| B | Build (hover a structure: U upgrade, X repair, Delete dismantle) |
| I, C, V | Pack, craft, settlement |
| M, F, R, K, J | World map, factions, research, bestiary, campaign |
| Q | Sound a Horde Lure at a tide |
| Esc | Pause, save |

## What interacts

- **Contamination** per region changes water, wildlife, resources and your health. Decontaminators
  lower it, which also removes rare mutant resources.
- **Evolution**: creatures absorb mutation where they live (wolf, radwolf, bonefang, alpha).
- **Beast tides** form where mutation pressure peaks, pick a settlement by distance, population,
  structures, noise and contamination, march there and wreck it. Walls, manned towers, turrets,
  traps, allies and lures answer them.
- **Five rival settlements** produce, eat, trade, raid, grow and can be destroyed for good.
- **Campaign**: six stages; win by killing the Titan, forging the Stabilizer and holding your core.
  Lose if the Genesis Bloom reaches 100% (or on death in hardcore).

## Screenshots

`screenshots/` are unedited captures of the game's own rendering. The campaign bot in
`game/src/demo/` plays one seed through the real simulation using only player actions;
`node tests/buildScenes.mjs <dir>` saves the game state at four moments and Chrome renders those
states (`?shot=siege`, `expedition`, `dominion`, `victory` replays the same scripts in the browser,
where floating-point differences can lead to a different play-through). Two things are staged on top
of play: the siege summons its tide with the same function the world uses, and the expedition places
its three beasts around the player. The scene banners are captions added by the scene script.

## Tests

```sh
npm test
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
