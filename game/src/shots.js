// Emberfall Tactics — deterministic screenshot scenes behind ?shot=start|play|keep|end.
// Each scene drives the real World rules (initiative queue, reachable tiles,
// weapon bands, forecasts) into a representative mid-game moment, so the frame
// is exactly what a player sees; the same seed always gives the same frame.
import { tileToScreen } from './render.js';

function place(unit, x, y, hp) {
  unit.x = x; unit.y = y; unit.px = x; unit.py = y;
  if (hp !== undefined) unit.hp = hp;
  unit.facing = unit.team === 'player' ? 1 : -1;
}

function byClass(world, cls, team) {
  return world.units.find((u) => u.cls === cls && u.team === team);
}

// Put `unit` at the head of the initiative queue and open its move phase,
// with the blue move range and red weapon band the player would see.
function activate(world, state, unit) {
  world.current = unit;
  world.queue = world.units.filter((u) => u.alive && u !== unit)
    .sort((a, b) => b.speed - a.speed || a.id - b.id);
  state.phase = 'move';
  state.cursor = { x: unit.x, y: unit.y };
  const reach = world.reachable(unit);
  state.moveTiles = new Set(reach.dist.keys());
  state.attackTiles = new Set(
    world.attackTiles(unit).map((t) => `${t.x},${t.y}`),
  );
  state.healTiles = new Set();
  state.pathTiles = new Set();
}

function floater(world, state, unit, text, color, big = false) {
  const p = tileToScreen(unit.px, unit.py, world.terrainAt(unit.x, unit.y).height);
  state.floaters.push({ x: p.x, y: p.y - 74, text, color, big, t: 0.18, life: 1.1 });
}

function burst(world, state, unit, color, n = 16) {
  const p = tileToScreen(unit.px, unit.py, world.terrainAt(unit.x, unit.y).height);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    state.particles.push({
      x: p.x + Math.cos(a) * (8 + (i % 5) * 5), y: p.y - 34 + Math.sin(a) * 16,
      vx: Math.cos(a) * 40, vy: Math.sin(a) * 30 - 24, r: 2 + (i % 3), color, t: 0.12, life: 0.8,
    });
  }
}

export function stageShot(name, world, state) {
  state.floaters = [];
  state.particles = [];
  state.projectiles = [];
  if (name === 'play') {
    // Mid-battle on Emberford Fields, round 2: Sera has just wounded a raider,
    // Odile is up next with her move range and fire band lit, forecast open.
    world.loadLevel(0);
    world.round = 2;
    place(byClass(world, 'knight', 'player'), 6, 3, 27);
    place(byClass(world, 'archer', 'player'), 3, 3, 24);
    place(byClass(world, 'mage', 'player'), 6, 5, 19);
    place(byClass(world, 'cleric', 'player'), 3, 6, 26);
    const raiders = world.units.filter((u) => u.cls === 'raider');
    place(raiders[0], 7, 3, 19);
    place(raiders[1], 7, 5, 12);
    place(byClass(world, 'crossbow', 'enemy'), 8, 3, 22);
    place(byClass(world, 'pyromancer', 'enemy'), 8, 6, 15);
    world.log = [
      'Fenwick hits Crossbow for 8.',
      'Raider hits Sera for 5.',
      'Sera hits Raider for 9.',
      'Odile is ready — fire band lit.',
    ];
    const odile = byClass(world, 'mage', 'player');
    activate(world, state, odile);
    const target = raiders[1];
    state.cursor = { x: target.x, y: target.y };
    state.hoverUnit = target;
    const f = world.forecast(odile, target);
    state.forecast = { attacker: odile, defender: target, ...f, counter: false, counterDamage: 0 };
    floater(world, state, raiders[0], '−9', '#ffd166');
    burst(world, state, raiders[0], '#ffb454');
    state.screen = 'play';
    return;
  }
  if (name === 'keep') {
    // The finale: Sera faces the Ember Warden before his walls, round 3.
    world.loadLevel(2);
    world.round = 3;
    place(byClass(world, 'knight', 'player'), 6, 2, 24);
    place(byClass(world, 'archer', 'player'), 4, 4, 18);
    place(byClass(world, 'mage', 'player'), 5, 5, 22);
    place(byClass(world, 'cleric', 'player'), 4, 6, 21);
    place(byClass(world, 'warden', 'enemy'), 7, 2, 41);
    place(byClass(world, 'brute', 'enemy'), 6, 3, 30);
    place(byClass(world, 'raider', 'enemy'), 6, 5, 19);
    place(byClass(world, 'pyromancer', 'enemy'), 9, 2, 20);
    world.log = [
      'Ember Warden hits Sera for 10.',
      'Odile hits Crag Brute for 11 (critical!).',
      'Bram mends Fenwick (+6).',
      'Sera is ready — the Warden is in reach.',
    ];
    const sera = byClass(world, 'knight', 'player');
    activate(world, state, sera);
    const warden = byClass(world, 'warden', 'enemy');
    state.cursor = { x: warden.x, y: warden.y };
    state.hoverUnit = warden;
    const f = world.forecast(sera, warden);
    state.forecast = { attacker: sera, defender: warden, ...f, counter: true, counterDamage: 11 };
    floater(world, state, byClass(world, 'brute', 'enemy'), '−11 CRIT!', '#ff8c66', true);
    burst(world, state, byClass(world, 'brute', 'enemy'), '#ff5714', 20);
    state.screen = 'play';
    return;
  }
  if (name === 'end') {
    // Campaign victory: the Warden fallen, all four heroes standing.
    world.loadLevel(2);
    world.round = 6;
    place(byClass(world, 'knight', 'player'), 7, 2, 18);
    place(byClass(world, 'archer', 'player'), 5, 3, 24);
    place(byClass(world, 'mage', 'player'), 6, 4, 13);
    place(byClass(world, 'cleric', 'player'), 5, 5, 26);
    for (const foe of world.living('enemy')) {
      foe.alive = false; foe.hp = 0; foe.deathT = 2;
    }
    world.current = null;
    world.queue = [];
    state.screen = 'campaign';
    state.phase = 'over';
    return;
  }
  // start: the title over the Emberford battlefield.
  world.loadLevel(0);
  place(byClass(world, 'knight', 'player'), 4, 4, 34);
  place(byClass(world, 'archer', 'player'), 3, 3, 24);
  place(byClass(world, 'mage', 'player'), 3, 5, 22);
  place(byClass(world, 'cleric', 'player'), 2, 6, 26);
  const raiders = world.units.filter((u) => u.cls === 'raider');
  place(raiders[0], 7, 3, 28);
  place(raiders[1], 7, 5, 12);
  state.screen = 'title';
  state.menuIndex = 0;
}
