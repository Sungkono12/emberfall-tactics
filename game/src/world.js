// Emberfall Tactics — rules, maps, units and enemy AI.
// A complete original turn-based tactics game: individual initiative turns on an
// isometric grid, terrain that bends movement and combat, counterattacks, a
// three-map campaign, and an AI that hunts kills and uses cover.
export const GRID_W = 10;
export const GRID_H = 8;

// Terrain: move cost to enter, cover (defense), evade (hit chance taken away),
// height for the isometric renderer, and whether ranged units gain from it.
export const TERRAIN = {
  '.': { name: 'Embergrass', cost: 1, cover: 0, evade: 0, height: 0 },
  f: { name: 'Cinderwood', cost: 2, cover: 2, evade: 15, height: 0 },
  h: { name: 'High ground', cost: 2, cover: 1, evade: 10, height: 16, rangedBonus: true },
  '~': { name: 'Ashwater', cost: Infinity, cover: 0, evade: 0, height: -7 },
  e: { name: 'Ember vent', cost: 1, cover: 0, evade: 0, height: 0, burn: 3 },
  r: { name: 'Old ruin', cost: 1, cover: 3, evade: 10, height: 4 },
  '#': { name: 'Keep wall', cost: Infinity, cover: 0, evade: 0, height: 34 },
};

// Unit classes: hit points, attack, defense, movement, speed (initiative),
// weapon range band, and how their strike is drawn.
export const CLASSES = {
  knight: { label: 'Ember Knight', hp: 38, atk: 14, def: 5, move: 4, speed: 6, minRange: 1, maxRange: 1, weapon: 'sword' },
  archer: { label: 'Thorn Archer', hp: 26, atk: 12, def: 2, move: 4, speed: 9, minRange: 2, maxRange: 3, weapon: 'bow' },
  mage: { label: 'Cinder Mage', hp: 24, atk: 15, def: 1, move: 3, speed: 7, minRange: 1, maxRange: 2, weapon: 'staff', splash: true },
  cleric: { label: 'Dawn Cleric', hp: 28, atk: 9, def: 3, move: 4, speed: 8, minRange: 1, maxRange: 1, weapon: 'mace', heal: 15 },
  raider: { label: 'Ash Raider', hp: 26, atk: 10, def: 3, move: 4, speed: 7, minRange: 1, maxRange: 1, weapon: 'axe' },
  crossbow: { label: 'Gloom Crossbow', hp: 22, atk: 10, def: 2, move: 3, speed: 8, minRange: 2, maxRange: 3, weapon: 'crossbow' },
  pyromancer: { label: 'Pyromancer', hp: 20, atk: 12, def: 1, move: 3, speed: 6, minRange: 1, maxRange: 2, weapon: 'staff', splash: true },
  brute: { label: 'Crag Brute', hp: 40, atk: 14, def: 4, move: 3, speed: 4, minRange: 1, maxRange: 1, weapon: 'club' },
  warden: { label: 'Ember Warden', hp: 48, atk: 16, def: 5, move: 3, speed: 5, minRange: 1, maxRange: 2, weapon: 'greatsword', boss: true },
};

const PARTY = [
  { cls: 'knight', name: 'Sera', x: 1, y: 5 },
  { cls: 'archer', name: 'Fenwick', x: 0, y: 3 },
  { cls: 'mage', name: 'Odile', x: 1, y: 2 },
  { cls: 'cleric', name: 'Bram', x: 0, y: 6 },
];

export const LEVELS = [
  {
    name: 'I · Emberford Fields',
    objective: 'Rout the ash raiders',
    intro: 'Raiders burn the ford farms. Hold the grass, use the cinderwood.',
    rows: [
      '....ff....',
      '..f....h..',
      '....~~..f.',
      '.h..~~....',
      '....~~.e..',
      '..f....f..',
      '....r.....',
      '.f....h...',
    ],
    foes: [
      { cls: 'raider', name: 'Raider', x: 8, y: 2 },
      { cls: 'raider', name: 'Raider', x: 7, y: 5 },
      { cls: 'crossbow', name: 'Crossbow', x: 9, y: 4 },
      { cls: 'pyromancer', name: 'Pyromancer', x: 8, y: 6 },
    ],
  },
  {
    name: 'II · The Ashen Ford',
    objective: 'Cross the river and break the ambush',
    intro: 'One bridge, high banks, and crossbows in the trees.',
    rows: [
      '...f~~.h..',
      '.h..~~..f.',
      '....~~....',
      '..f.r...e.',
      '....~~.f..',
      '.f..~~....',
      '....~~..h.',
      '..h.~~.f..',
    ],
    foes: [
      { cls: 'raider', name: 'Raider', x: 7, y: 3 },
      { cls: 'brute', name: 'Crag Brute', x: 8, y: 4 },
      { cls: 'crossbow', name: 'Crossbow', x: 9, y: 1 },
      { cls: 'crossbow', name: 'Crossbow', x: 9, y: 6 },
      { cls: 'pyromancer', name: 'Pyromancer', x: 7, y: 6 },
    ],
  },
  {
    name: 'III · Cinder Keep',
    objective: 'Slay the Ember Warden',
    intro: 'The Warden waits behind his walls. End the burning.',
    rows: [
      '....##....',
      '.f..##..f.',
      '....r...h.',
      '..e....e..',
      '.h..ff....',
      '....ff..r.',
      '..f....f..',
      '....h.....',
    ],
    foes: [
      { cls: 'warden', name: 'Ember Warden', x: 8, y: 0 },
      { cls: 'brute', name: 'Crag Brute', x: 7, y: 3 },
      { cls: 'raider', name: 'Raider', x: 6, y: 5 },
      { cls: 'pyromancer', name: 'Pyromancer', x: 9, y: 2 },
    ],
  },
];

// Deterministic RNG so ?shot= scenes and seeded games replay identically.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let nextId = 1;
function makeUnit(spec, team) {
  const c = CLASSES[spec.cls];
  return {
    id: nextId++, cls: spec.cls, name: spec.name, team,
    x: spec.x, y: spec.y, hp: c.hp, maxHp: c.hp,
    atk: c.atk, def: c.def, move: c.move, speed: c.speed,
    minRange: c.minRange, maxRange: c.maxRange, weapon: c.weapon,
    splash: !!c.splash, heal: c.heal || 0, boss: !!c.boss,
    alive: true, acted: false, facing: team === 'player' ? 1 : -1,
    px: spec.x, py: spec.y, flash: 0, lunge: 0, lungeX: 0, lungeY: 0, deathT: 0,
  };
}

export class World {
  constructor(seed = 1) {
    this.rng = makeRng(seed);
    this.levelIndex = 0;
    this.round = 1;
    this.log = [];
    this.loadLevel(0);
  }

  loadLevel(index) {
    this.levelIndex = index;
    this.level = LEVELS[index];
    this.tiles = this.level.rows.map((row) => row.split(''));
    this.units = [
      ...PARTY.map((p) => makeUnit(p, 'player')),
      ...this.level.foes.map((f) => makeUnit(f, 'enemy')),
    ];
    this.round = 1;
    this.queue = [];
    this.current = null;
    this.say(`${this.level.name} — ${this.level.objective}.`);
    this.nextActivation();
  }

  say(text) {
    this.log.push(text);
    if (this.log.length > 5) this.log.shift();
  }

  terrainAt(x, y) { return TERRAIN[this.tiles[y][x]]; }
  inBounds(x, y) { return x >= 0 && y >= 0 && x < GRID_W && y < GRID_H; }
  unitAt(x, y) { return this.units.find((u) => u.alive && u.x === x && u.y === y) || null; }
  living(team) { return this.units.filter((u) => u.alive && u.team === team); }
  outcome() {
    if (this.living('enemy').length === 0) return 'won';
    if (this.living('player').length === 0) return 'lost';
    return null;
  }

  // Initiative: fastest first; ties broken by team then id, stable all game.
  buildQueue() {
    this.queue = this.units.filter((u) => u.alive)
      .sort((a, b) => b.speed - a.speed || (a.team === b.team ? a.id - b.id : a.team === 'player' ? -1 : 1));
    for (const u of this.units) u.acted = false;
  }

  nextActivation() {
    if (this.outcome()) { this.current = null; return null; }
    if (this.queue.length === 0) {
      if (this.current !== null || this.round > 1 || this.units.some((u) => u.acted)) this.round += this.current === null && this.round === 1 && !this.units.some((u) => u.acted) ? 0 : 1;
      this.buildQueue();
    }
    while (this.queue.length && !this.queue[0].alive) this.queue.shift();
    this.current = this.queue.shift() || null;
    if (this.current) {
      const t = this.terrainAt(this.current.x, this.current.y);
      if (t.burn && this.current.alive) {
        this.current.hp -= t.burn;
        this.say(`${this.current.name} is scorched by the ember vent (−${t.burn}).`);
        if (this.current.hp <= 0) { this.current.hp = 0; this.current.alive = false; this.current.deathT = 0.001; }
      }
    }
    return this.current;
  }

  // Dijkstra over terrain costs; occupied tiles block passage and landing.
  reachable(unit) {
    const dist = new Map([[`${unit.x},${unit.y}`, 0]]);
    const prev = new Map();
    const frontier = [{ x: unit.x, y: unit.y, d: 0 }];
    while (frontier.length) {
      frontier.sort((a, b) => a.d - b.d);
      const cur = frontier.shift();
      if (cur.d > (dist.get(`${cur.x},${cur.y}`) ?? Infinity)) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cur.x + dx, ny = cur.y + dy;
        if (!this.inBounds(nx, ny)) continue;
        const cost = this.terrainAt(nx, ny).cost;
        if (!Number.isFinite(cost)) continue;
        const occ = this.unitAt(nx, ny);
        if (occ && occ !== unit) continue;
        const nd = cur.d + cost;
        if (nd <= unit.move && nd < (dist.get(`${nx},${ny}`) ?? Infinity)) {
          dist.set(`${nx},${ny}`, nd);
          prev.set(`${nx},${ny}`, `${cur.x},${cur.y}`);
          frontier.push({ x: nx, y: ny, d: nd });
        }
      }
    }
    return { dist, prev };
  }

  pathTo(reach, x, y) {
    const path = [];
    let key = `${x},${y}`;
    while (key) {
      const [px, py] = key.split(',').map(Number);
      path.unshift({ x: px, y: py });
      key = reach.prev.get(key);
    }
    return path;
  }

  rangeBand(unit, fromX = unit.x, fromY = unit.y) {
    const bonus = this.terrainAt(fromX, fromY).rangedBonus && unit.maxRange > 1 ? 1 : 0;
    return { min: unit.minRange, max: unit.maxRange + bonus };
  }

  // Tiles the unit could strike from a given square (for the red highlight).
  attackTiles(unit, fromX = unit.x, fromY = unit.y) {
    const { min, max } = this.rangeBand(unit, fromX, fromY);
    const tiles = [];
    for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) {
      const d = Math.abs(x - fromX) + Math.abs(y - fromY);
      if (d >= min && d <= max) tiles.push({ x, y });
    }
    return tiles;
  }

  targetsFrom(unit, fromX = unit.x, fromY = unit.y) {
    const { min, max } = this.rangeBand(unit, fromX, fromY);
    return this.units.filter((u) => {
      if (!u.alive || u.team === unit.team) return false;
      const d = Math.abs(u.x - fromX) + Math.abs(u.y - fromY);
      return d >= min && d <= max;
    });
  }

  healTargetsFrom(unit, fromX = unit.x, fromY = unit.y) {
    if (!unit.heal) return [];
    return this.units.filter((u) => u.alive && u.team === unit.team && u.hp < u.maxHp &&
      Math.abs(u.x - fromX) + Math.abs(u.y - fromY) <= 1);
  }

  forecast(attacker, defender) {
    const ground = this.terrainAt(defender.x, defender.y);
    const highBonus = this.terrainAt(attacker.x, attacker.y).rangedBonus && attacker.maxRange > 1 ? 2 : 0;
    const damage = Math.max(1, attacker.atk + highBonus - defender.def - ground.cover);
    const hit = Math.max(35, Math.min(100, 92 - ground.evade));
    return { damage, hit, crit: 10, lethal: damage >= defender.hp };
  }

  // Resolve one strike. Returns events for the renderer to animate.
  strike(attacker, defender, { counter = false } = {}) {
    const f = this.forecast(attacker, defender);
    const events = [];
    const roll = this.rng() * 100;
    if (roll > f.hit) {
      events.push({ type: 'miss', unit: defender, text: 'MISS' });
      this.say(`${attacker.name} misses ${defender.name}.`);
      return events;
    }
    const crit = this.rng() * 100 < f.crit;
    let damage = f.damage + Math.floor(this.rng() * 3) - 1;
    if (counter) damage = Math.ceil(damage / 2);
    if (crit) damage = Math.round(damage * 1.5);
    damage = Math.max(1, damage);
    defender.hp -= damage;
    defender.flash = 1;
    events.push({ type: crit ? 'crit' : 'hit', unit: defender, text: crit ? `${damage} CRIT!` : `−${damage}` });
    this.say(`${attacker.name} ${counter ? 'counters' : 'hits'} ${defender.name} for ${damage}${crit ? ' (critical!)' : ''}.`);
    if (attacker.splash && !counter) {
      for (const other of this.units) {
        if (!other.alive || other === defender || other.team === attacker.team) continue;
        if (Math.abs(other.x - defender.x) + Math.abs(other.y - defender.y) === 1) {
          const splash = Math.max(1, Math.floor(damage / 2));
          other.hp -= splash;
          other.flash = 1;
          events.push({ type: 'hit', unit: other, text: `−${splash}` });
          if (other.hp <= 0) this.kill(other, events);
        }
      }
    }
    if (defender.hp <= 0) this.kill(defender, events);
    return events;
  }

  kill(unit, events) {
    unit.hp = 0;
    unit.alive = false;
    unit.deathT = 0.001;
    events.push({ type: 'death', unit, text: 'FALLEN' });
    this.say(`${unit.name} has fallen!`);
  }

  healUnit(healer, ally) {
    const amount = Math.min(healer.heal, ally.maxHp - ally.hp);
    ally.hp += amount;
    this.say(`${healer.name} mends ${ally.name} (+${amount}).`);
    return [{ type: 'heal', unit: ally, text: `+${amount}` }];
  }

  canCounter(defender, attacker) {
    if (!defender.alive || !attacker.alive) return false;
    const { min, max } = this.rangeBand(defender);
    const d = Math.abs(defender.x - attacker.x) + Math.abs(defender.y - attacker.y);
    return d >= min && d <= max;
  }

  // Enemy AI: score every reachable square × every target it could strike
  // from there; kills and wounded prey score highest, cover and high ground
  // break ties, ember vents and standing in the open are penalised. With no
  // target in reach it advances on the nearest hero, preferring cover.
  planEnemy(unit) {
    const reach = this.reachable(unit);
    let best = null;
    for (const key of reach.dist.keys()) {
      const [x, y] = key.split(',').map(Number);
      const ground = this.terrainAt(x, y);
      const coverScore = ground.cover * 2 + ground.evade / 10 - (ground.burn ? 6 : 0);
      const targets = this.targetsFrom(unit, x, y);
      for (const target of targets) {
        const savedX = unit.x, savedY = unit.y;
        unit.x = x; unit.y = y;
        const f = this.forecast(unit, target);
        unit.x = savedX; unit.y = savedY;
        let score = f.damage * (f.hit / 100) * 3 + coverScore;
        if (f.lethal) score += 40;
        score += (1 - target.hp / target.maxHp) * 10;
        if (target.heal) score += 4;
        if (unit.maxRange > 1) score += Math.abs(target.x - x) + Math.abs(target.y - y);
        if (!best || score > best.score) best = { score, x, y, target };
      }
      if (targets.length === 0) {
        const nearest = Math.min(...this.living('player').map((p) => Math.abs(p.x - x) + Math.abs(p.y - y)));
        const score = -nearest * 4 + coverScore + (unit.maxRange > 1 && nearest <= 3 ? 3 : 0);
        if (!best || score > best.score) best = { score, x, y, target: null };
      }
    }
    return { ...best, path: this.pathTo(reach, best.x, best.y) };
  }
}
