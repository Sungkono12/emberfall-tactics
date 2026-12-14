# Emberfall Tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Sungkono12/emberfall-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Sungkono12/emberfall-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Entered in the [make.fun turn-based tactics bounty](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).

A complete, original **turn-based tactics** game that runs offline in a desktop
browser from plain static files — no libraries, no network requests, every
sprite and sound drawn/synthesised in code at run time.

Lead Sera's ember company across three burning maps — **Emberford Fields**,
**The Ashen Ford**, and **Cinder Keep** — and slay the Ember Warden.

![Mid-battle on Emberford Fields](screenshots/1-battle.jpg)

## How it plays

- **Initiative turns** — units act one at a time, fastest first; the turn-order
  rail on the right always shows who is up next, with live HP bars.
- **Move, then act** — blue tiles are the active hero's move range (Dijkstra
  over terrain costs), red tiles are the weapon band. After moving you may
  strike, mend an ally, wait, or undo the move.
- **Four hero classes** — Sera the Ember Knight (sword + shield), Fenwick the
  Thorn Archer (range 2–3, never adjacent), Odile the Cinder Mage (splash
  fire), Bram the Dawn Cleric (mends 15 HP, still swings a mace).
- **Terrain matters** — cinderwood costs 2 to enter and gives cover +2 /
  evade 15; high ground gives cover +1 and ranged units +1 range and +2
  attack; ruins give cover +3; ashwater blocks movement; ember vents scorch
  whoever starts a turn on them.
- **Combat depth** — damage = ATK − DEF − cover, 10% criticals at ×1.5,
  surviving defenders in range **counterattack** for half, mages splash half
  damage to neighbours, and a forecast card shows damage / hit / crit /
  counter before you commit.
- **Enemy AI** — raiders, crossbows, pyromancers, a crag brute and the Ember
  Warden score every reachable square × target: kills and wounded prey first,
  cover and high ground as tie-breakers, ember vents avoided.
- **Polish** — isometric raised terrain with animated ashwater and glowing
  vents, class-distinct animated units, lunge/projectile attack animations,
  damage floaters, particles, screen shake, drifting embers, a battle log,
  title/help/victory/defeat screens, and a WebAudio synth soundtrack of cues.

## Controls

| Input | Action |
| --- | --- |
| Mouse click | Move / strike / mend / press buttons |
| WASD or arrows + Enter | Move the gold cursor, confirm |
| Tab | Jump cursor to the active hero |
| E | Wait (end this hero's turn) |
| Esc | Undo move (after moving) / back |
| H | Help · M mute · R restart map |

## Run it

```sh
node serve.ts          # serves game/ on http://localhost:8080
# or open game/index.html through any static file server
```

Deterministic screenshot scenes (used for `screenshots/`):
`?shot=start|play|keep|end&seed=1`.

## Entry layout (make.fun)

- `main.ts` — builds the dossier (Node 22+, standard library only)
- `vendor/makefun-game.ts` — the make.fun library, copied unchanged from the kit
- `game/` — the playable game: `index.html` + ES modules in `game/src/`
  (`world.js` rules/AI, `render.js` isometric renderer, `main.js` shell/input,
  `shots.js` screenshot scenes, `audio.js` synth)
- `screenshots/` — 4 real renders of the game (1280×720)
- `shots.json` — how each screenshot was staged

Build the submission dossier with:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
