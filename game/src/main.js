// Emberfall Tactics — game shell: screens, input (mouse + keyboard), the
// activation state machine (move → act → counter → next), animation queue,
// enemy turns, and the deterministic ?shot= screenshot scenes.
import { World, GRID_W, GRID_H } from './world.js';
import {
  VIEW_W, VIEW_H, tileToScreen, screenToTile,
  drawBoard, drawHud, drawTitle, drawHelp, drawEnd,
} from './render.js';
import { stageShot } from './shots.js';
import { sfx, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 1;
const shot = params.get('shot');

const world = new World(seed);
const state = {
  screen: 'title', // title | help | play | won | lost | campaign
  phase: 'move', // move | action | anim | enemy | over
  time: 0, menuIndex: 0, muted: false,
  mouse: { x: -99, y: -99 }, cursor: { x: 1, y: 5 },
  moveTiles: null, attackTiles: null, healTiles: null, pathTiles: null,
  hoverUnit: null, forecast: null, buttons: [],
  floaters: [], particles: [], projectiles: [], shake: 0,
};
let reach = null; // Dijkstra result for the active unit's move phase
let preMove = null; // where the active unit stood before moving (undo)
let animQueue = [];
let enemyTimer = 0;

function announce(text) { if (statusEl) statusEl.textContent = text; }

// ---------- activation flow ----------
function beginActivation() {
  state.forecast = null;
  state.hoverUnit = null;
  const outcome = world.outcome();
  if (outcome) return endMap(outcome);
  const unit = world.current;
  if (!unit || !unit.alive) { world.nextActivation(); return beginActivation(); }
  state.cursor = { x: unit.x, y: unit.y };
  announce(`${unit.name}'s turn. ${world.level.objective}.`);
  if (unit.team === 'enemy') {
    state.phase = 'enemy';
    state.moveTiles = state.attackTiles = state.healTiles = state.pathTiles = null;
    enemyTimer = 0.55;
  } else {
    sfx.turn();
    openMovePhase(unit);
  }
}

function openMovePhase(unit) {
  state.phase = 'move';
  preMove = { x: unit.x, y: unit.y };
  reach = world.reachable(unit);
  state.moveTiles = new Set(reach.dist.keys());
  // Red weapon band from the current square, minus the blue move tiles.
  state.attackTiles = new Set(
    world.attackTiles(unit).map((t) => `${t.x},${t.y}`),
  );
  state.healTiles = new Set();
  state.pathTiles = new Set();
}

function openActionPhase(unit) {
  state.phase = 'action';
  state.moveTiles = null;
  state.pathTiles = null;
  state.attackTiles = new Set(world.attackTiles(unit).map((t) => `${t.x},${t.y}`));
  state.healTiles = new Set(world.healTargetsFrom(unit).map((u) => `${u.x},${u.y}`));
}

function finishActivation(unit) {
  unit.acted = true;
  state.moveTiles = state.attackTiles = state.healTiles = state.pathTiles = null;
  state.forecast = null;
  const outcome = world.outcome();
  if (outcome) return endMap(outcome);
  world.nextActivation();
  beginActivation();
}

function endMap(outcome) {
  state.phase = 'over';
  state.moveTiles = state.attackTiles = state.healTiles = null;
  if (outcome === 'won' && world.levelIndex >= 2) {
    state.screen = 'campaign';
    sfx.victory();
    announce('Campaign complete. The Ember Warden has fallen.');
  } else if (outcome === 'won') {
    state.screen = 'won';
    sfx.victory();
    announce(`Victory on ${world.level.name}.`);
  } else {
    state.screen = 'lost';
    sfx.defeat();
    announce('The company has fallen.');
  }
}

function startLevel(index) {
  world.loadLevel(index);
  state.screen = 'play';
  state.floaters = []; state.particles = []; state.projectiles = [];
  animQueue = [];
  announce(`${world.level.name}. ${world.level.intro}`);
  beginActivation();
}

// ---------- animation queue ----------
function enqueue(step) { animQueue.push(step); }
function waitStep(seconds) {
  let t = 0;
  return (dt) => { t += dt; return t >= seconds; };
}

function animateMove(unit, path, done) {
  if (path.length <= 1) { done(); return; }
  sfx.move();
  let seg = 1;
  let t = 0;
  const SEG_TIME = 0.15;
  enqueue((dt) => {
    t += dt;
    const from = path[seg - 1];
    const to = path[seg];
    unit.facing = to.x > from.x ? 1 : to.x < from.x ? -1 : unit.facing;
    const k = Math.min(1, t / SEG_TIME);
    unit.px = from.x + (to.x - from.x) * k;
    unit.py = from.y + (to.y - from.y) * k - Math.sin(k * Math.PI) * 0.12;
    if (k >= 1) {
      seg += 1; t = 0;
      if (seg >= path.length) {
        unit.x = path[path.length - 1].x;
        unit.y = path[path.length - 1].y;
        unit.px = unit.x; unit.py = unit.y;
        done();
        return true;
      }
    }
    return false;
  });
}

function unitScreen(unit) {
  const p = tileToScreen(unit.px, unit.py, world.terrainAt(unit.x, unit.y).height);
  return { x: p.x, y: p.y - 34 };
}

function spawnFloater(unit, text, color, big = false) {
  const p = unitScreen(unit);
  state.floaters.push({ x: p.x, y: p.y - 40, text, color, big, t: 0, life: 1.15 });
}

function spawnBurst(unit, color, n = 18) {
  const p = unitScreen(unit);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 30 + Math.random() * 80;
    state.particles.push({
      x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
      r: 1.6 + Math.random() * 2.6, color, t: 0, life: 0.55 + Math.random() * 0.4,
    });
  }
}

function applyEvents(events) {
  for (const ev of events) {
    if (ev.type === 'miss') { spawnFloater(ev.unit, ev.text, '#cfd8dc'); sfx.miss(); }
    else if (ev.type === 'heal') { spawnFloater(ev.unit, ev.text, '#7bf1a8'); spawnBurst(ev.unit, '#7bf1a8', 14); sfx.heal(); }
    else if (ev.type === 'death') { spawnFloater(ev.unit, ev.text, '#ff8c66', true); spawnBurst(ev.unit, '#ffb454', 26); sfx.death(); }
    else {
      spawnFloater(ev.unit, ev.text, ev.type === 'crit' ? '#ff8c66' : '#ffd166', ev.type === 'crit');
      spawnBurst(ev.unit, '#ffb454');
      sfx.hurt();
      state.shake = Math.max(state.shake, ev.type === 'crit' ? 7 : 4);
    }
  }
}

// One strike with its lunge / projectile, impact events, then the counter.
function animateAttack(attacker, defender, done) {
  const ranged = Math.abs(attacker.x - defender.x) + Math.abs(attacker.y - defender.y) > 1;
  attacker.facing = defender.x >= attacker.x ? 1 : -1;
  let t = 0;
  const DUR = ranged ? 0.42 : 0.34;
  const from = unitScreen(attacker);
  const to = unitScreen(defender);
  let projectile = null;
  if (ranged) {
    projectile = {
      x: from.x, y: from.y - 14, vx: 0, vy: 0,
      kind: attacker.weapon === 'staff' ? 'fire' : 'arrow',
    };
    state.projectiles.push(projectile);
    if (projectile.kind === 'fire') sfx.fire(); else sfx.arrow();
  } else {
    sfx.sword();
  }
  enqueue((dt) => {
    t += dt;
    const k = Math.min(1, t / DUR);
    if (ranged && projectile) {
      const arc = Math.sin(k * Math.PI) * -46;
      projectile.x = from.x + (to.x - from.x) * k;
      projectile.y = from.y - 14 + (to.y - from.y + 14) * k + arc;
      projectile.vx = to.x - from.x;
      projectile.vy = (to.y - from.y) + Math.cos(k * Math.PI) * -46;
    } else {
      const lunge = Math.sin(k * Math.PI);
      attacker.lunge = lunge;
      attacker.lungeX = (to.x - from.x) * 0.32 * lunge;
      attacker.lungeY = (to.y - from.y) * 0.32 * lunge;
    }
    if (k >= 1) {
      attacker.lunge = 0; attacker.lungeX = 0; attacker.lungeY = 0;
      if (projectile) state.projectiles = state.projectiles.filter((p) => p !== projectile);
      applyEvents(world.strike(attacker, defender));
      done();
      return true;
    }
    return false;
  });
}

function performAttack(attacker, defender) {
  state.phase = 'anim';
  state.moveTiles = state.attackTiles = state.healTiles = null;
  state.forecast = null;
  animateAttack(attacker, defender, () => {
    if (world.canCounter(defender, attacker) && !world.outcome()) {
      enqueue(waitStep(0.38));
      enqueue((dt) => {
        animateAttackCounter(defender, attacker, () => finishActivation(attacker));
        return true;
      });
    } else {
      enqueue(waitStep(0.3));
      enqueue(() => { finishActivation(attacker); return true; });
    }
  });
}

function animateAttackCounter(defender, attacker, done) {
  const ranged = Math.abs(defender.x - attacker.x) + Math.abs(defender.y - attacker.y) > 1;
  defender.facing = attacker.x >= defender.x ? 1 : -1;
  let t = 0;
  const DUR = 0.34;
  const from = unitScreen(defender);
  const to = unitScreen(attacker);
  let projectile = null;
  if (ranged) {
    projectile = { x: from.x, y: from.y - 14, vx: 0, vy: 0, kind: defender.weapon === 'staff' ? 'fire' : 'arrow' };
    state.projectiles.push(projectile);
  }
  enqueue((dt) => {
    t += dt;
    const k = Math.min(1, t / DUR);
    if (ranged && projectile) {
      projectile.x = from.x + (to.x - from.x) * k;
      projectile.y = from.y - 14 + (to.y - from.y + 14) * k - Math.sin(k * Math.PI) * 40;
      projectile.vx = to.x - from.x; projectile.vy = to.y - from.y;
    } else {
      const lunge = Math.sin(k * Math.PI);
      defender.lunge = lunge;
      defender.lungeX = (to.x - from.x) * 0.3 * lunge;
      defender.lungeY = (to.y - from.y) * 0.3 * lunge;
    }
    if (k >= 1) {
      defender.lunge = 0; defender.lungeX = 0; defender.lungeY = 0;
      if (projectile) state.projectiles = state.projectiles.filter((p) => p !== projectile);
      applyEvents(world.strike(defender, attacker, { counter: true }));
      enqueue(waitStep(0.3));
      enqueue(() => { done(); return true; });
      return true;
    }
    return false;
  });
}

function performHeal(healer, ally) {
  state.phase = 'anim';
  state.attackTiles = state.healTiles = null;
  healer.facing = ally.x >= healer.x ? 1 : -1;
  enqueue(waitStep(0.25));
  enqueue(() => {
    applyEvents(world.healUnit(healer, ally));
    return true;
  });
  enqueue(waitStep(0.45));
  enqueue(() => { finishActivation(healer); return true; });
}

function runEnemy(unit) {
  state.phase = 'anim';
  const plan = world.planEnemy(unit);
  world.say(`${unit.name} ${plan.target ? `moves to strike ${plan.target.name}.` : 'advances.'}`);
  animateMove(unit, plan.path, () => {
    if (plan.target && plan.target.alive && world.targetsFrom(unit).includes(plan.target)) {
      performAttack(unit, plan.target);
    } else {
      enqueue(waitStep(0.25));
      enqueue(() => { finishActivation(unit); return true; });
    }
  });
}

// ---------- player input ----------
function clickTile(tile) {
  const unit = world.current;
  if (!unit || unit.team !== 'player' || !tile) return;
  const clicked = world.unitAt(tile.x, tile.y);
  if (state.phase === 'move') {
    // Strike without moving if the foe is already in the weapon band.
    if (clicked && clicked.team === 'enemy' && world.targetsFrom(unit).includes(clicked)) {
      return performAttack(unit, clicked);
    }
    if (clicked && clicked.team === 'player' && clicked !== unit && world.healTargetsFrom(unit).includes(clicked)) {
      return performHeal(unit, clicked);
    }
    const key = `${tile.x},${tile.y}`;
    if (state.moveTiles?.has(key) && (!clicked || clicked === unit)) {
      const path = world.pathTo(reach, tile.x, tile.y);
      state.phase = 'anim';
      state.moveTiles = state.attackTiles = state.pathTiles = null;
      animateMove(unit, path, () => openActionPhase(unit));
      sfx.select();
    }
  } else if (state.phase === 'action') {
    if (clicked && clicked.team === 'enemy' && world.targetsFrom(unit).includes(clicked)) {
      return performAttack(unit, clicked);
    }
    if (clicked && clicked.team === 'player' && world.healTargetsFrom(unit).includes(clicked)) {
      return performHeal(unit, clicked);
    }
    if (clicked === unit) return finishActivation(unit); // click self = wait
  }
}

function pressButton(id) {
  sfx.select();
  if (id === 'start') startLevel(0);
  else if (id === 'level2') startLevel(1);
  else if (id === 'level3') startLevel(2);
  else if (id === 'help') state.screen = 'help';
  else if (id === 'back') state.screen = 'title';
  else if (id === 'next') startLevel(world.levelIndex + 1);
  else if (id === 'retry' || id === 'again') startLevel(id === 'again' ? 0 : world.levelIndex);
  else if (id === 'title') { state.screen = 'title'; world.loadLevel(0); }
  else if (id === 'wait' && world.current) finishActivation(world.current);
  else if (id === 'undo' && world.current && preMove) {
    const unit = world.current;
    unit.x = preMove.x; unit.y = preMove.y; unit.px = unit.x; unit.py = unit.y;
    openMovePhase(unit);
  }
}

function toLogical(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (VIEW_W / rect.width),
    y: (event.clientY - rect.top) * (VIEW_H / rect.height),
  };
}

canvas.addEventListener('pointermove', (event) => {
  state.mouse = toLogical(event);
  if (state.screen !== 'play') return;
  const tile = screenToTile(world, state.mouse.x, state.mouse.y);
  if (tile) {
    state.cursor = tile;
    state.hoverUnit = world.unitAt(tile.x, tile.y);
    updateForecast(tile);
    if (state.phase === 'move' && reach && state.moveTiles?.has(`${tile.x},${tile.y}`)) {
      state.pathTiles = new Set(world.pathTo(reach, tile.x, tile.y).map((p) => `${p.x},${p.y}`));
    } else if (state.phase === 'move') state.pathTiles = new Set();
  }
});

function updateForecast(tile) {
  const unit = world.current;
  state.forecast = null;
  if (!unit || unit.team !== 'player') return;
  if (state.phase !== 'action' && state.phase !== 'move') return;
  const target = world.unitAt(tile.x, tile.y);
  if (target && target.team === 'enemy' && world.targetsFrom(unit).includes(target)) {
    const f = world.forecast(unit, target);
    const counter = world.canCounter(target, unit);
    const counterDamage = counter ? world.forecast(target, unit).damage : 0;
    state.forecast = { attacker: unit, defender: target, ...f, counter, counterDamage };
  }
}

canvas.addEventListener('pointerdown', (event) => {
  state.mouse = toLogical(event);
  const button = state.buttons.find((b) =>
    state.mouse.x >= b.x && state.mouse.x <= b.x + b.w && state.mouse.y >= b.y && state.mouse.y <= b.y + b.h);
  if (button) return pressButton(button.id);
  if (state.screen === 'play') {
    clickTile(screenToTile(world, state.mouse.x, state.mouse.y));
  }
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'm') { state.muted = toggleMute(); return; }
  if (state.screen === 'title') {
    const ids = ['start', 'help', 'level2', 'level3'];
    if (key === 'arrowdown' || key === 's') state.menuIndex = (state.menuIndex + 1) % ids.length;
    else if (key === 'arrowup' || key === 'w') state.menuIndex = (state.menuIndex + ids.length - 1) % ids.length;
    else if (key === 'enter' || key === ' ') pressButton(ids[state.menuIndex]);
    return;
  }
  if (state.screen === 'help') {
    if (key === 'escape' || key === 'h' || key === 'enter') state.screen = 'title';
    return;
  }
  if (state.screen === 'won' || state.screen === 'lost' || state.screen === 'campaign') {
    if (key === 'enter' || key === ' ') pressButton(state.screen === 'won' ? 'next' : state.screen === 'campaign' ? 'again' : 'retry');
    else if (key === 'escape') pressButton('title');
    return;
  }
  // play screen
  if (key === 'h') { state.screen = 'help'; return; }
  if (key === 'r') { startLevel(world.levelIndex); return; }
  const unit = world.current;
  const moves = { arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0], arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1] };
  if (moves[key]) {
    const [dx, dy] = moves[key];
    state.cursor = {
      x: Math.max(0, Math.min(GRID_W - 1, state.cursor.x + dx)),
      y: Math.max(0, Math.min(GRID_H - 1, state.cursor.y + dy)),
    };
    state.hoverUnit = world.unitAt(state.cursor.x, state.cursor.y);
    updateForecast(state.cursor);
    event.preventDefault();
  } else if (key === 'tab') {
    if (unit) state.cursor = { x: unit.x, y: unit.y };
    event.preventDefault();
  } else if (key === 'enter' || key === ' ') {
    clickTile(state.cursor);
    event.preventDefault();
  } else if (key === 'e') {
    if (unit && unit.team === 'player' && (state.phase === 'move' || state.phase === 'action')) finishActivation(unit);
  } else if (key === 'escape') {
    if (state.phase === 'action') pressButton('undo');
    else { state.screen = 'title'; world.loadLevel(0); }
  }
});

// ---------- frame ----------
function resize() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}
window.addEventListener('resize', resize);
resize();

if (shot) {
  stageShot(shot, world, state);
  state.time = 2.35; // frozen, representative animation phase
} else {
  world.loadLevel(0);
}

let last = performance.now();
function frame(now) {
  const dt = shot ? 0 : Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;
  if (dt > 0) {
    if (animQueue.length) {
      if (animQueue[0](dt)) animQueue.shift();
    } else if (state.screen === 'play' && state.phase === 'enemy' && world.current) {
      enemyTimer -= dt;
      if (enemyTimer <= 0) runEnemy(world.current);
    }
    for (const u of world.units) {
      if (u.flash > 0) u.flash = Math.max(0, u.flash - dt * 3);
      if (!u.alive && u.deathT > 0 && u.deathT < 2) u.deathT += dt;
    }
    for (const f of state.floaters) f.t += dt;
    state.floaters = state.floaters.filter((f) => f.t < f.life);
    for (const p of state.particles) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 130 * dt; }
    state.particles = state.particles.filter((p) => p.t < p.life);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 26);
  }
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  if (state.screen === 'title') drawTitle(ctx, world, state, state.time);
  else if (state.screen === 'help') { drawBoard(ctx, world, state, state.time); drawHelp(ctx, state); }
  else if (state.screen === 'play') { drawBoard(ctx, world, state, state.time); drawHud(ctx, world, state, state.time); }
  else drawEnd(ctx, world, state, state.time, state.screen !== 'lost', state.screen === 'campaign');
  ctx.restore();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
