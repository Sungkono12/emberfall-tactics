// Emberfall Tactics — isometric canvas renderer. Every sprite is drawn with
// shapes at run time: raised terrain, cinderwood trees, keep walls, animated
// ashwater, class-distinct units, initiative rail, forecast card and title art.
import { GRID_W, GRID_H, TERRAIN, CLASSES } from './world.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;
const TILE_W = 92;
const TILE_H = 46;
const ORIGIN_X = 428;
const ORIGIN_Y = 118;

export function tileToScreen(gx, gy, height = 0) {
  return {
    x: ORIGIN_X + (gx - gy) * (TILE_W / 2),
    y: ORIGIN_Y + (gx + gy) * (TILE_H / 2) - height,
  };
}

// Inverse isometric pick: nearest tile centre wins, height-aware enough for play.
export function screenToTile(world, sx, sy) {
  let best = null;
  let bestD = Infinity;
  for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) {
    const p = tileToScreen(x, y, world.terrainAt(x, y).height);
    const d = Math.abs(sx - p.x) / (TILE_W / 2) + Math.abs(sy - p.y) / (TILE_H / 2);
    if (d < bestD) { bestD = d; best = { x, y }; }
  }
  return bestD <= 1.15 ? best : null;
}

const PALETTES = {
  knight: { body: '#3e6fb4', trim: '#f2c14e', skin: '#f0c297', plume: '#e4572e' },
  archer: { body: '#3f7d4e', trim: '#d9b26a', skin: '#c98a5a', plume: '#7fb069' },
  mage: { body: '#6c3fa0', trim: '#ffb454', skin: '#f0c297', plume: '#b388eb' },
  cleric: { body: '#e8e3d5', trim: '#f2c14e', skin: '#8a5a3b', plume: '#fff3b0' },
  raider: { body: '#7a3b2e', trim: '#c9c9c9', skin: '#c98a5a', plume: '#402a23' },
  crossbow: { body: '#4a4e69', trim: '#9a8c98', skin: '#f0c297', plume: '#22223b' },
  pyromancer: { body: '#8c2f39', trim: '#ff9f1c', skin: '#e8b08a', plume: '#ff5714' },
  brute: { body: '#5d4a36', trim: '#a98467', skin: '#7f5539', plume: '#33261a' },
  warden: { body: '#2b2d42', trim: '#ff5714', skin: '#d9d9d9', plume: '#ff5714' },
};

function diamond(ctx, cx, cy, w, h) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - h / 2);
  ctx.lineTo(cx + w / 2, cy);
  ctx.lineTo(cx, cy + h / 2);
  ctx.lineTo(cx - w / 2, cy);
  ctx.closePath();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(24,20,32,0.88)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,193,78,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function hash(x, y) {
  let n = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967296;
}

const TILE_COLORS = {
  '.': ['#7fae56', '#6f9c4a', '#5d8a3e'],
  f: ['#4e7d46', '#40693b', '#33552f'],
  h: ['#a8a06b', '#948c5a', '#7d764a'],
  '~': ['#3d7ea6', '#2f6a8f', '#255a7a'],
  e: ['#4a3230', '#3d2927', '#2f1f1e'],
  r: ['#9b9484', '#857e6e', '#6f695c'],
  '#': ['#6b6f7e', '#585c6b', '#464a58'],
};

function drawTile(ctx, world, x, y, time, state) {
  const code = world.tiles[y][x];
  const terrain = TERRAIN[code];
  const [top, left, right] = TILE_COLORS[code];
  const depth = 15 + Math.max(0, terrain.height);
  const p = tileToScreen(x, y, terrain.height);
  const checker = (x + y) % 2 === 0;
  // Sides first, then the top face.
  ctx.fillStyle = left;
  ctx.beginPath();
  ctx.moveTo(p.x - TILE_W / 2, p.y); ctx.lineTo(p.x, p.y + TILE_H / 2);
  ctx.lineTo(p.x, p.y + TILE_H / 2 + depth); ctx.lineTo(p.x - TILE_W / 2, p.y + depth);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = right;
  ctx.beginPath();
  ctx.moveTo(p.x + TILE_W / 2, p.y); ctx.lineTo(p.x, p.y + TILE_H / 2);
  ctx.lineTo(p.x, p.y + TILE_H / 2 + depth); ctx.lineTo(p.x + TILE_W / 2, p.y + depth);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = checker ? top : shade(top, -8);
  diamond(ctx, p.x, p.y, TILE_W, TILE_H);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,26,18,0.28)';
  ctx.lineWidth = 1;
  ctx.stroke();
  const r = hash(x, y);
  if (code === '.') {
    ctx.strokeStyle = 'rgba(46,84,32,0.55)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      const gx = p.x - 18 + hash(x * 3 + i, y) * 36;
      const gy = p.y - 6 + hash(x, y * 3 + i) * 12;
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 2, gy - 6); ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 5, gy - 7); ctx.stroke();
    }
    if (r > 0.72) { ctx.fillStyle = '#f6d365'; ctx.beginPath(); ctx.arc(p.x + 14, p.y + 3, 2.4, 0, 7); ctx.fill(); }
  } else if (code === '~') {
    ctx.strokeStyle = 'rgba(190,230,250,0.65)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 2; i++) {
      const wy = p.y - 7 + i * 13 + Math.sin(time * 2 + x + i * 2) * 1.6;
      ctx.beginPath();
      ctx.moveTo(p.x - 24 + i * 10, wy);
      ctx.quadraticCurveTo(p.x - 8 + i * 10, wy - 4, p.x + 8 + i * 8, wy);
      ctx.stroke();
    }
  } else if (code === 'e') {
    const glow = 0.65 + Math.sin(time * 3.4 + x * 2 + y) * 0.3;
    ctx.fillStyle = `rgba(255,${Math.floor(90 + glow * 70)},30,${0.75 * glow})`;
    diamond(ctx, p.x, p.y, TILE_W * 0.52, TILE_H * 0.52);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(p.x, p.y, 4 + glow * 2, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,140,40,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(p.x - 20, p.y + 6); ctx.lineTo(p.x - 6, p.y - 2); ctx.lineTo(p.x + 8, p.y + 4); ctx.lineTo(p.x + 22, p.y - 4); ctx.stroke();
  } else if (code === 'r') {
    ctx.fillStyle = 'rgba(70,64,54,0.5)';
    ctx.fillRect(p.x - 22, p.y - 4, 16, 7);
    ctx.fillRect(p.x + 6, p.y + 2, 18, 7);
    ctx.fillRect(p.x - 6, p.y - 10, 12, 6);
  } else if (code === 'h') {
    ctx.fillStyle = 'rgba(90,84,54,0.65)';
    ctx.beginPath();
    ctx.moveTo(p.x - 16, p.y + 6); ctx.lineTo(p.x - 4, p.y - 8); ctx.lineTo(p.x + 8, p.y + 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e9e4cf';
    ctx.beginPath();
    ctx.moveTo(p.x - 8, p.y - 3); ctx.lineTo(p.x - 4, p.y - 8); ctx.lineTo(p.x, p.y - 3); ctx.closePath(); ctx.fill();
  }
  // Highlights: movement (blue), attack band (red), heal (green), cursor (gold).
  const key = `${x},${y}`;
  let fill = null;
  if (state.moveTiles?.has(key)) fill = 'rgba(64,156,255,0.42)';
  if (state.attackTiles?.has(key)) fill = 'rgba(255,64,64,0.40)';
  if (state.healTiles?.has(key)) fill = 'rgba(80,230,140,0.42)';
  if (fill) {
    ctx.fillStyle = fill;
    diamond(ctx, p.x, p.y, TILE_W - 3, TILE_H - 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  if (state.cursor && state.cursor.x === x && state.cursor.y === y && state.screen === 'play') {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    diamond(ctx, p.x, p.y, TILE_W - 5, TILE_H - 3);
    ctx.stroke();
  }
  if (state.pathTiles?.has(key)) {
    ctx.fillStyle = 'rgba(255,240,180,0.9)';
    ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, 7); ctx.fill();
  }
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.max(0, Math.min(255, v + amt));
  return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

function drawTree(ctx, cx, cy, scale, dark) {
  ctx.fillStyle = '#5a3d28';
  ctx.fillRect(cx - 2.5 * scale, cy - 8 * scale, 5 * scale, 10 * scale);
  const greens = dark ? ['#23402a', '#2c5234', '#38663f'] : ['#2c5234', '#38663f', '#47804f'];
  for (let i = 0; i < 3; i++) {
    const w = (26 - i * 6) * scale;
    const topY = cy - (20 + i * 13) * scale;
    ctx.fillStyle = greens[i];
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, topY + 16 * scale);
    ctx.lineTo(cx, topY);
    ctx.lineTo(cx + w / 2, topY + 16 * scale);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,150,60,0.85)';
  ctx.beginPath(); ctx.arc(cx + 5 * scale, cy - 30 * scale, 2 * scale, 0, 7); ctx.fill();
}

function drawWall(ctx, cx, cy, time) {
  ctx.fillStyle = '#565b6b';
  ctx.fillRect(cx - 30, cy - 52, 60, 52);
  ctx.fillStyle = '#6b7080';
  for (let i = 0; i < 4; i++) ctx.fillRect(cx - 30 + i * 16, cy - 62, 10, 12);
  ctx.strokeStyle = 'rgba(30,32,44,0.6)';
  ctx.lineWidth = 1.4;
  for (let r = 0; r < 4; r++) {
    ctx.beginPath(); ctx.moveTo(cx - 30, cy - 40 + r * 13); ctx.lineTo(cx + 30, cy - 40 + r * 13); ctx.stroke();
  }
  ctx.fillStyle = '#8c2f39';
  ctx.fillRect(cx - 7, cy - 46, 14, 24);
  ctx.fillStyle = '#ffb454';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 42 + Math.sin(time * 5) * 1.5);
  ctx.lineTo(cx + 4, cy - 34); ctx.lineTo(cx - 4, cy - 34);
  ctx.closePath(); ctx.fill();
}

// One class-distinct chibi soldier: armour, plume or hood, weapon, team ring.
export function drawUnit(ctx, unit, cx, cy, time, opts = {}) {
  const pal = PALETTES[unit.cls];
  const scale = (unit.boss ? 1.28 : unit.cls === 'brute' ? 1.16 : 1) * (opts.scale || 1);
  const bob = unit.alive ? Math.sin(time * 2.6 + unit.id * 1.7) * 1.6 : 0;
  const alpha = unit.alive ? 1 : Math.max(0, 1 - unit.deathT * 1.6);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx + (unit.lungeX || 0), cy + bob + (unit.lungeY || 0));
  ctx.scale(unit.facing * scale, scale);
  // Shadow + team ring
  ctx.fillStyle = 'rgba(10,14,10,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 2 - bob, 17, 6.5, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = unit.team === 'player' ? '#57b6ff' : '#ff5d5d';
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.ellipse(0, 2 - bob, 18, 7, 0, 0, 7); ctx.stroke();
  if (opts.active) {
    ctx.strokeStyle = `rgba(255,209,102,${0.65 + Math.sin(time * 6) * 0.3})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 2 - bob, 23, 9, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = '#ffd166';
    const ay = -66 + Math.sin(time * 6) * 3;
    ctx.beginPath(); ctx.moveTo(-6, ay); ctx.lineTo(6, ay); ctx.lineTo(0, ay + 9); ctx.closePath(); ctx.fill();
  }
  // Legs + boots
  ctx.fillStyle = shade(pal.body, -38);
  ctx.fillRect(-9, -14, 7, 13);
  ctx.fillRect(2, -14, 7, 13);
  ctx.fillStyle = '#3a2c22';
  ctx.fillRect(-10, -3, 9, 4);
  ctx.fillRect(1, -3, 9, 4);
  // Torso armour with trim belt and emblem
  ctx.fillStyle = unit.flash > 0.4 ? '#ffffff' : pal.body;
  roundRect(ctx, -12, -38, 24, 26, 7); ctx.fill();
  ctx.fillStyle = pal.trim;
  ctx.fillRect(-12, -17, 24, 4);
  ctx.beginPath(); ctx.arc(0, -29, 4.4, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  roundRect(ctx, -12, -38, 9, 26, 7); ctx.fill();
  // Cape for heroes and the Warden
  if (unit.team === 'player' || unit.boss) {
    ctx.fillStyle = unit.boss ? '#571c24' : '#7a2e35';
    ctx.beginPath();
    ctx.moveTo(-11, -36); ctx.lineTo(-19, -6 + Math.sin(time * 3 + unit.id) * 2); ctx.lineTo(-7, -8); ctx.closePath(); ctx.fill();
  }
  // Head, helmet / hood, plume
  ctx.fillStyle = pal.skin;
  ctx.beginPath(); ctx.arc(0, -46, 10, 0, 7); ctx.fill();
  ctx.fillStyle = '#26221f';
  ctx.beginPath(); ctx.arc(3.6, -46, 1.7, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(8, -46, 1.4, 0, 7); ctx.fill();
  if (unit.cls === 'mage' || unit.cls === 'pyromancer' || unit.cls === 'cleric') {
    ctx.fillStyle = pal.body;
    ctx.beginPath();
    ctx.moveTo(-11, -44); ctx.quadraticCurveTo(-10, -60, 2, -62);
    ctx.quadraticCurveTo(13, -58, 11, -44); ctx.quadraticCurveTo(0, -51, -11, -44);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = pal.trim;
    ctx.beginPath(); ctx.arc(2, -61, 3, 0, 7); ctx.fill();
  } else {
    ctx.fillStyle = unit.cls === 'warden' ? '#1d1f30' : '#9aa3b2';
    ctx.beginPath(); ctx.arc(0, -48, 10.6, Math.PI, 0); ctx.fill();
    ctx.fillRect(-10.6, -49, 21.2, 3.4);
    ctx.fillStyle = pal.plume;
    ctx.beginPath();
    ctx.moveTo(-2, -58); ctx.quadraticCurveTo(-13, -64, -16, -52);
    ctx.quadraticCurveTo(-8, -55, -2, -52); ctx.closePath(); ctx.fill();
    if (unit.boss) {
      ctx.strokeStyle = '#ff5714'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(-8, -56); ctx.lineTo(-15, -66); ctx.moveTo(8, -56); ctx.lineTo(15, -66); ctx.stroke();
    }
  }
  drawWeapon(ctx, unit, pal, time);
  // Shield arm for knight / raider / warden
  if (unit.cls === 'knight' || unit.cls === 'raider' || unit.cls === 'warden') {
    ctx.fillStyle = unit.cls === 'knight' ? '#31517d' : '#4a3428';
    ctx.beginPath();
    ctx.moveTo(-19, -36); ctx.lineTo(-8, -36); ctx.lineTo(-8, -22);
    ctx.quadraticCurveTo(-13.5, -15, -19, -22); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = pal.trim; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = pal.trim;
    ctx.beginPath(); ctx.arc(-13.5, -28, 3, 0, 7); ctx.fill();
  }
  ctx.restore();
  // HP bar (unflipped)
  if (unit.alive && !opts.noBar) {
    const w = 40 * scale;
    const bx = cx - w / 2, by = cy - 68 * scale + bob;
    ctx.fillStyle = 'rgba(12,12,18,0.78)';
    roundRect(ctx, bx - 1.5, by - 1.5, w + 3, 8, 3); ctx.fill();
    const frac = Math.max(0, unit.hp / unit.maxHp);
    ctx.fillStyle = frac > 0.5 ? '#58cc6a' : frac > 0.25 ? '#f2c14e' : '#e4572e';
    if (frac > 0) { roundRect(ctx, bx, by, w * frac, 5, 2.5); ctx.fill(); }
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${unit.hp}`, cx, by - 3);
  }
}

function drawWeapon(ctx, unit, pal, time) {
  ctx.save();
  ctx.translate(13, -30);
  ctx.rotate(unit.lunge > 0 ? -0.9 * unit.lunge : Math.sin(time * 2.6 + unit.id) * 0.06);
  ctx.fillStyle = pal.skin;
  ctx.beginPath(); ctx.arc(0, 0, 4, 0, 7); ctx.fill();
  switch (unit.weapon) {
    case 'sword': case 'greatsword': {
      const len = unit.weapon === 'greatsword' ? 40 : 30;
      ctx.fillStyle = '#5a3d28'; ctx.fillRect(-2, -4, 4, 9);
      ctx.fillStyle = pal.trim; ctx.fillRect(-7, -6, 14, 3.4);
      ctx.fillStyle = unit.boss ? '#ffb454' : '#dfe6ee';
      ctx.beginPath();
      ctx.moveTo(-3, -6); ctx.lineTo(0, -6 - len); ctx.lineTo(3, -6); ctx.closePath(); ctx.fill();
      break;
    }
    case 'axe': {
      ctx.fillStyle = '#5a3d28'; ctx.fillRect(-2, -26, 4, 32);
      ctx.fillStyle = '#c7cedb';
      ctx.beginPath();
      ctx.moveTo(2, -26); ctx.quadraticCurveTo(16, -22, 15, -10);
      ctx.quadraticCurveTo(8, -14, 2, -14); ctx.closePath(); ctx.fill();
      break;
    }
    case 'club': {
      ctx.fillStyle = '#6b4a2f';
      ctx.beginPath();
      ctx.moveTo(-3, 4); ctx.lineTo(-6, -24); ctx.quadraticCurveTo(0, -30, 6, -24);
      ctx.lineTo(3, 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#8a8f98';
      for (const [sx, sy] of [[-4, -18], [3, -22], [0, -12]]) { ctx.beginPath(); ctx.arc(sx, sy, 2.2, 0, 7); ctx.fill(); }
      break;
    }
    case 'mace': {
      ctx.fillStyle = '#5a3d28'; ctx.fillRect(-2, -20, 4, 24);
      ctx.fillStyle = '#f2c14e';
      ctx.beginPath(); ctx.arc(0, -24, 7, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath(); ctx.arc(-2, -27, 2.4, 0, 7); ctx.fill();
      break;
    }
    case 'staff': {
      ctx.fillStyle = '#5a3d28'; ctx.fillRect(-1.8, -34, 3.6, 42);
      const glow = 0.7 + Math.sin(time * 4 + unit.id * 2) * 0.3;
      ctx.fillStyle = unit.team === 'player' ? `rgba(120,200,255,${glow})` : `rgba(255,120,40,${glow})`;
      ctx.beginPath(); ctx.arc(0, -39, 6.5, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(-2, -41, 2, 0, 7); ctx.fill();
      break;
    }
    case 'bow': {
      ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(2, -12, 17, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = 'rgba(240,240,230,0.9)'; ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(2 + Math.cos(-1.25) * 17, -12 + Math.sin(-1.25) * 17);
      ctx.lineTo(2 + Math.cos(1.25) * 17, -12 + Math.sin(1.25) * 17);
      ctx.stroke();
      ctx.strokeStyle = '#d9b26a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-4, -12); ctx.lineTo(16, -12); ctx.stroke();
      ctx.fillStyle = '#e4572e';
      ctx.beginPath(); ctx.moveTo(16, -12); ctx.lineTo(11, -15); ctx.lineTo(11, -9); ctx.closePath(); ctx.fill();
      break;
    }
    case 'crossbow': {
      ctx.fillStyle = '#5a3d28'; ctx.fillRect(-4, -16, 22, 5);
      ctx.strokeStyle = '#8a6a45'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.arc(14, -13.5, 13, -1.15, 1.15); ctx.stroke();
      ctx.strokeStyle = '#ddd'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(19, -25); ctx.lineTo(19, -2); ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

function drawBackdrop(ctx, time, levelIndex) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  if (levelIndex === 2) { sky.addColorStop(0, '#241a33'); sky.addColorStop(0.55, '#5b2a3a'); sky.addColorStop(1, '#8c3b2e'); }
  else if (levelIndex === 1) { sky.addColorStop(0, '#2c3e5d'); sky.addColorStop(0.55, '#7a5a6e'); sky.addColorStop(1, '#c97b4a'); }
  else { sky.addColorStop(0, '#35507a'); sky.addColorStop(0.55, '#8a6a7d'); sky.addColorStop(1, '#e09a5a'); }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Low sun + drifting cloud bands
  const sun = ctx.createRadialGradient(1050, 120, 8, 1050, 120, 190);
  sun.addColorStop(0, 'rgba(255,214,140,0.95)');
  sun.addColorStop(0.25, 'rgba(255,160,80,0.55)');
  sun.addColorStop(1, 'rgba(255,140,60,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(820, 0, 460, 340);
  ctx.fillStyle = 'rgba(255,235,200,0.16)';
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 317 + time * (6 + i * 2)) % 1450) - 90;
    const cy = 42 + i * 30;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 95, 13, 0, 0, 7);
    ctx.ellipse(cx + 55, cy + 5, 70, 10, 0, 0, 7);
    ctx.fill();
  }
  // Mountain silhouettes, two ridges
  for (const [base, color, seed] of [[300, 'rgba(52,44,74,0.75)', 3], [360, 'rgba(38,34,52,0.9)', 7]]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, base);
    for (let x = 0; x <= VIEW_W; x += 80) {
      ctx.lineTo(x + 40, base - 60 - hash(x, seed) * 110);
      ctx.lineTo(x + 80, base - hash(x + 9, seed) * 30);
    }
    ctx.lineTo(VIEW_W, VIEW_H); ctx.lineTo(0, VIEW_H);
    ctx.closePath(); ctx.fill();
  }
  // Ground apron under the board
  ctx.fillStyle = 'rgba(30,36,28,0.92)';
  ctx.beginPath();
  ctx.ellipse(428, 470, 560, 215, 0, 0, 7);
  ctx.fill();
}

function drawEmbers(ctx, time, count = 46) {
  for (let i = 0; i < count; i++) {
    const speed = 14 + hash(i, 1) * 26;
    const x = (hash(i, 2) * VIEW_W + Math.sin(time * 0.7 + i) * 22 + VIEW_W) % VIEW_W;
    const y = VIEW_H - ((hash(i, 3) * VIEW_H + time * speed) % VIEW_H);
    const r = 1 + hash(i, 4) * 2.4;
    ctx.fillStyle = `rgba(255,${140 + Math.floor(hash(i, 5) * 80)},50,${0.35 + hash(i, 6) * 0.5})`;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }
}

export function drawBoard(ctx, world, state, time) {
  drawBackdrop(ctx, time, world.levelIndex);
  ctx.save();
  ctx.translate(state.boardOffsetX || 0, state.boardOffsetY || 0);
  // Painter's order: back rows first; decorations and units ride their tile.
  const cells = [];
  for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) cells.push({ x, y });
  cells.sort((a, b) => (a.x + a.y) - (b.x + b.y));
  for (const { x, y } of cells) drawTile(ctx, world, x, y, time, state);
  const sprites = [];
  for (const { x, y } of cells) {
    const code = world.tiles[y][x];
    if (code === 'f') sprites.push({ depth: x + y, kind: 'tree', x, y });
    if (code === '#') sprites.push({ depth: x + y, kind: 'wall', x, y });
  }
  for (const unit of world.units) {
    if (unit.alive || unit.deathT > 0) sprites.push({ depth: unit.px + unit.py + 0.4, kind: 'unit', unit });
  }
  sprites.sort((a, b) => a.depth - b.depth);
  for (const s of sprites) {
    if (s.kind === 'tree') {
      const p = tileToScreen(s.x, s.y, 0);
      drawTree(ctx, p.x - 16, p.y + 4, 0.95, false);
      drawTree(ctx, p.x + 17, p.y + 8, 1.2, true);
      drawTree(ctx, p.x + 1, p.y - 4, 0.8, false);
    } else if (s.kind === 'wall') {
      const p = tileToScreen(s.x, s.y, TERRAIN['#'].height);
      drawWall(ctx, p.x, p.y + 22, time);
    } else {
      const u = s.unit;
      const groundH = world.inBounds(Math.round(u.px), Math.round(u.py))
        ? world.terrainAt(Math.round(u.px), Math.round(u.py)).height : 0;
      const p = tileToScreen(u.px, u.py, groundH);
      drawUnit(ctx, u, p.x, p.y + 6, time, { active: world.current === u && state.screen === 'play' });
    }
  }
  // Projectiles, particles, floating combat text
  for (const pr of state.projectiles || []) {
    ctx.save();
    ctx.translate(pr.x, pr.y);
    ctx.rotate(Math.atan2(pr.vy, pr.vx));
    if (pr.kind === 'arrow') {
      ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(9, 0); ctx.stroke();
      ctx.fillStyle = '#e4572e';
      ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(6, -3.4); ctx.lineTo(6, 3.4); ctx.closePath(); ctx.fill();
    } else {
      const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 15);
      g.addColorStop(0, '#fff3b0'); g.addColorStop(0.45, pr.kind === 'heal' ? '#7bf1a8' : '#ff8c42'); g.addColorStop(1, 'rgba(255,80,30,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, 15, 0, 7); ctx.fill();
    }
    ctx.restore();
  }
  for (const pt of state.particles || []) {
    ctx.fillStyle = pt.color;
    ctx.globalAlpha = Math.max(0, 1 - pt.t / pt.life);
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.textAlign = 'center';
  for (const f of state.floaters || []) {
    ctx.font = `900 ${f.big ? 30 : 22}px system-ui, sans-serif`;
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(20,14,10,0.85)';
    ctx.globalAlpha = Math.max(0, 1 - f.t / f.life);
    ctx.strokeText(f.text, f.x, f.y - f.t * 42);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y - f.t * 42);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  drawEmbers(ctx, time, state.screen === 'title' ? 70 : 34);
}

function text(ctx, str, x, y, font, color, align = 'left') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(str, x, y);
}

export function drawHud(ctx, world, state, time) {
  // Top bar: map, objective, round, enemy count
  panel(ctx, 16, 12, 856, 52);
  text(ctx, world.level.name, 34, 45, '700 24px Georgia, serif', '#ffd166');
  text(ctx, `⚔ ${world.level.objective}`, 330, 45, '600 17px system-ui, sans-serif', '#f4ead8');
  text(ctx, `Round ${world.round}   ·   Foes left ${world.living('enemy').length}`, 856, 45, '600 16px system-ui, sans-serif', '#cdbfa5', 'right');
  drawTurnOrder(ctx, world, state, time);
  drawUnitCard(ctx, world, state);
  drawLog(ctx, world);
  drawPrompt(ctx, world, state, time);
}

function drawTurnOrder(ctx, world, state, time) {
  const x = 892, y = 12, w = 372;
  panel(ctx, x, y, w, 400);
  text(ctx, 'TURN ORDER', x + 20, y + 34, '800 16px system-ui, sans-serif', '#ffd166');
  text(ctx, 'initiative · fastest first', x + w - 18, y + 34, '500 13px system-ui, sans-serif', '#a99f8d', 'right');
  const order = [world.current, ...world.queue].filter((u) => u && u.alive).slice(0, 7);
  order.forEach((unit, i) => {
    const ry = y + 50 + i * 49;
    const isCurrent = i === 0;
    ctx.fillStyle = isCurrent ? 'rgba(242,193,78,0.22)' : 'rgba(255,255,255,0.05)';
    roundRect(ctx, x + 12, ry, w - 24, 43, 9); ctx.fill();
    if (isCurrent) { ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.6; ctx.stroke(); }
    ctx.save();
    ctx.beginPath(); ctx.arc(x + 40, ry + 22, 18, 0, 7); ctx.clip();
    ctx.fillStyle = unit.team === 'player' ? '#274b73' : '#5d2b2b';
    ctx.fillRect(x + 20, ry, 40, 44);
    const mini = { ...unit, px: 0, py: 0, lunge: 0, lungeX: 0, lungeY: 0, flash: 0, facing: 1 };
    drawUnit(ctx, mini, x + 40, ry + 40, time, { scale: 0.52, noBar: true });
    ctx.restore();
    text(ctx, unit.name, x + 68, ry + 20, '700 16px system-ui, sans-serif', '#fff');
    text(ctx, CLASSES[unit.cls].label, x + 68, ry + 37, '500 12.5px system-ui, sans-serif', '#b8ab93');
    // mini HP
    const bw = 82;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, x + w - bw - 52, ry + 14, bw, 9, 4); ctx.fill();
    const frac = Math.max(0, unit.hp / unit.maxHp);
    ctx.fillStyle = frac > 0.5 ? '#58cc6a' : frac > 0.25 ? '#f2c14e' : '#e4572e';
    if (frac > 0) { roundRect(ctx, x + w - bw - 52, ry + 14, bw * frac, 9, 4); ctx.fill(); }
    text(ctx, `${unit.hp}/${unit.maxHp}`, x + w - 16, ry + 37, '600 12px system-ui, sans-serif', '#d8cdb6', 'right');
    if (isCurrent) text(ctx, '▶ NOW', x + w - 16, ry + 20, '800 12px system-ui, sans-serif', '#ffd166', 'right');
  });
}

function drawUnitCard(ctx, world, state) {
  const unit = state.hoverUnit || world.current;
  if (!unit) return;
  const x = 16, y = 548, w = 360, h = 156;
  panel(ctx, x, y, w, h);
  ctx.save();
  ctx.beginPath(); ctx.arc(x + 52, y + 58, 40, 0, 7); ctx.clip();
  ctx.fillStyle = unit.team === 'player' ? '#274b73' : '#5d2b2b';
  ctx.fillRect(x + 10, y + 16, 84, 84);
  drawUnit(ctx, { ...unit, lunge: 0, lungeX: 0, lungeY: 0, flash: 0, facing: 1 }, x + 52, y + 96, state.time, { scale: 1.05, noBar: true });
  ctx.restore();
  ctx.strokeStyle = unit.team === 'player' ? '#57b6ff' : '#ff5d5d';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(x + 52, y + 58, 40, 0, 7); ctx.stroke();
  text(ctx, unit.name, x + 108, y + 40, '700 24px Georgia, serif', '#fff');
  text(ctx, CLASSES[unit.cls].label, x + 108, y + 62, '600 14px system-ui, sans-serif', '#ffd166');
  const ground = world.terrainAt(unit.x, unit.y);
  text(ctx, `On ${ground.name}${ground.cover ? ` · cover +${ground.cover}` : ''}${ground.evade ? ` · evade ${ground.evade}` : ''}`,
    x + 108, y + 84, '500 13px system-ui, sans-serif', '#cdbfa5');
  const stats = [
    [`HP ${unit.hp}/${unit.maxHp}`, '#7bf1a8'], [`ATK ${unit.atk}`, '#ffb454'],
    [`DEF ${unit.def}`, '#9ecbff'], [`MOV ${unit.move}`, '#d8cdb6'],
    [`RNG ${unit.minRange}–${unit.maxRange}`, '#f4a7c3'], [`SPD ${unit.speed}`, '#c3b2ff'],
  ];
  stats.forEach(([label, color], i) => {
    const sx = x + 20 + (i % 3) * 112;
    const sy = y + 118 + Math.floor(i / 3) * 26;
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    roundRect(ctx, sx, sy - 16, 102, 22, 6); ctx.fill();
    text(ctx, label, sx + 51, sy, '700 13.5px system-ui, sans-serif', color, 'center');
  });
  // Forecast vs the unit under the cursor while choosing a target
  if (state.forecast) {
    const f = state.forecast;
    panel(ctx, x + w + 14, y - 118, 300, 104);
    text(ctx, `${f.attacker.name} → ${f.defender.name}`, x + w + 34, y - 88, '700 17px system-ui, sans-serif', '#fff');
    text(ctx, `Damage ${f.damage}${f.lethal ? '  ·  LETHAL' : ''}    Hit ${f.hit}%    Crit ${f.crit}%`,
      x + w + 34, y - 60, '600 15px system-ui, sans-serif', f.lethal ? '#ff8c66' : '#ffd166');
    text(ctx, f.counter ? `Counter: ~${Math.ceil(f.counterDamage / 2)} damage back` : 'No counterattack',
      x + w + 34, y - 36, '500 14px system-ui, sans-serif', '#cdbfa5');
  }
}

function drawLog(ctx, world) {
  const x = 892, y = 424, w = 372, h = 128;
  panel(ctx, x, y, w, h);
  text(ctx, 'BATTLE LOG', x + 20, y + 28, '800 14px system-ui, sans-serif', '#ffd166');
  world.log.slice(-4).forEach((line, i, arr) => {
    text(ctx, line, x + 20, y + 54 + i * 21, '500 13.5px system-ui, sans-serif',
      i === arr.length - 1 ? '#f4ead8' : '#9d927c');
  });
}

function drawPrompt(ctx, world, state, time) {
  const current = world.current;
  let prompt = '';
  if (state.phase === 'move' && current) prompt = `${current.name}: choose where to move  ·  blue = move, red = strike band`;
  else if (state.phase === 'action' && current) prompt = `${current.name}: strike a red target${current.heal ? ', mend an ally,' : ''} or Wait`;
  else if (state.phase === 'enemy' && current) prompt = `Enemy turn — ${current.name} advances…`;
  else if (state.phase === 'anim') prompt = '…';
  if (prompt) {
    ctx.font = '700 17px system-ui, sans-serif';
    const w = ctx.measureText(prompt).width + 44;
    panel(ctx, 625 - w / 2, 664, w, 40);
    text(ctx, prompt, 625, 690, '700 17px system-ui, sans-serif', '#fff7e6', 'center');
  }
  // Action buttons (hit boxes shared with main.js via state.buttons)
  state.buttons = [];
  if (state.phase === 'action' && current && current.team === 'player') {
    const labels = [
      { id: 'wait', label: '⏳ Wait  [E]' },
      { id: 'undo', label: '↩ Undo move  [Esc]' },
    ];
    labels.forEach((b, i) => {
      const bx = 560 + i * 176, by = 604, bw = 164, bh = 44;
      state.buttons.push({ ...b, x: bx, y: by, w: bw, h: bh });
      const hover = state.mouse.x >= bx && state.mouse.x <= bx + bw && state.mouse.y >= by && state.mouse.y <= by + bh;
      ctx.fillStyle = hover ? 'rgba(242,193,78,0.92)' : 'rgba(24,20,32,0.9)';
      roundRect(ctx, bx, by, bw, bh, 10); ctx.fill();
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.6; ctx.stroke();
      text(ctx, b.label, bx + bw / 2, by + 28, '700 15.5px system-ui, sans-serif', hover ? '#2a1e10' : '#ffe9b8', 'center');
    });
  }
  text(ctx, 'Click / WASD + Enter · Esc cancel · H help', 892, 578, '500 13px system-ui, sans-serif', 'rgba(244,234,216,0.75)');
  text(ctx, `M sound ${state.muted ? '(muted 🔇)' : '(on 🔊)'} · R restart map`, 892, 602, '500 13px system-ui, sans-serif', 'rgba(244,234,216,0.75)');
}

export function drawTitle(ctx, world, state, time) {
  drawBoard(ctx, world, { ...state, screen: 'title', moveTiles: null, attackTiles: null, boardOffsetX: 205 }, time);
  const veil = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  veil.addColorStop(0, 'rgba(18,14,28,0.55)');
  veil.addColorStop(0.5, 'rgba(18,14,28,0.28)');
  veil.addColorStop(1, 'rgba(18,14,28,0.78)');
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.font = '900 96px Georgia, "Times New Roman", serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(40,16,8,0.9)';
  ctx.strokeText('EMBERFALL', VIEW_W / 2, 168);
  const grad = ctx.createLinearGradient(0, 90, 0, 175);
  grad.addColorStop(0, '#fff3b0'); grad.addColorStop(0.55, '#ffb454'); grad.addColorStop(1, '#e4572e');
  ctx.fillStyle = grad;
  ctx.fillText('EMBERFALL', VIEW_W / 2, 168);
  ctx.font = '700 34px Georgia, serif';
  ctx.fillStyle = '#f4ead8';
  ctx.fillText('—  T A C T I C S  —', VIEW_W / 2, 216);
  text(ctx, 'Lead Sera’s ember company across three burning maps. Every turn counts.',
    VIEW_W / 2, 254, 'italic 600 19px Georgia, serif', '#e8dcc4', 'center');
  state.buttons = [];
  const items = [
    { id: 'start', label: '⚔  Start Campaign' },
    { id: 'help', label: '📜  How to Play' },
    { id: 'level2', label: '🌉  Map II · The Ashen Ford' },
    { id: 'level3', label: '🏰  Map III · Cinder Keep' },
  ];
  items.forEach((item, i) => {
    const bw = 380, bh = 52, bx = VIEW_W / 2 - bw / 2, by = 300 + i * 66;
    state.buttons.push({ ...item, x: bx, y: by, w: bw, h: bh });
    const hover = state.mouse.x >= bx && state.mouse.x <= bx + bw && state.mouse.y >= by && state.mouse.y <= by + bh;
    const selected = state.menuIndex === i;
    ctx.fillStyle = hover || selected ? 'rgba(228,87,46,0.94)' : 'rgba(24,20,32,0.88)';
    roundRect(ctx, bx, by, bw, bh, 12); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = selected ? 3 : 1.6; ctx.stroke();
    text(ctx, item.label, VIEW_W / 2, by + 34, '700 20px system-ui, sans-serif', '#fff7e6', 'center');
  });
  text(ctx, 'Mouse or ↑↓ + Enter  ·  a complete tactics campaign in one page',
    VIEW_W / 2, 684, '500 15px system-ui, sans-serif', 'rgba(244,234,216,0.85)', 'center');
}

export function drawHelp(ctx, state) {
  ctx.fillStyle = 'rgba(14,12,22,0.9)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 290, 70, 700, 580);
  text(ctx, 'How to Play', 640, 132, '700 40px Georgia, serif', '#ffd166', 'center');
  const lines = [
    ['Goal', 'Rout every foe on each of the three maps. Lose all four heroes and the campaign falls.'],
    ['Turn order', 'Units act one at a time, fastest first — watch the rail on the right.'],
    ['Move, then act', 'Blue tiles are move range. After moving, red tiles are your weapon band:'],
    ['', 'click a foe to strike, click a wounded ally to mend (Bram), or Wait. Esc undoes a move.'],
    ['Terrain', 'Cinderwood costs 2, gives cover +2 and evade 15. High ground: cover +1,'],
    ['', 'ranged units gain +1 range and +2 attack. Ruins give cover +3. Ashwater blocks.'],
    ['', 'Ember vents scorch whoever starts a turn on them (−3 HP).'],
    ['Combat', 'Damage = ATK − DEF − cover. 10% criticals deal ×1.5. A surviving defender'],
    ['', 'in range counterattacks for half. Mages splash half damage to neighbours.'],
    ['Classes', 'Sera the Knight holds the line · Fenwick snipes from range 2–3 (never adjacent)'],
    ['', 'Odile splashes fire · Bram mends 15 HP and still swings a mace.'],
    ['Keys', 'Click, or WASD/arrows + Enter. Tab jumps the cursor to the active hero.'],
    ['', 'E wait · Esc cancel/undo · H help · M mute · R restart map.'],
  ];
  lines.forEach(([head, body], i) => {
    const y = 178 + i * 33;
    if (head) text(ctx, head, 340, y, '800 16px system-ui, sans-serif', '#ffb454');
    text(ctx, body, 470, y, '500 15.5px system-ui, sans-serif', '#f4ead8');
  });
  state.buttons = [{ id: 'back', label: 'Back', x: 540, y: 576, w: 200, h: 48 }];
  ctx.fillStyle = 'rgba(228,87,46,0.94)';
  roundRect(ctx, 540, 576, 200, 48, 10); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.stroke();
  text(ctx, '← Back  [Esc]', 640, 607, '700 17px system-ui, sans-serif', '#fff7e6', 'center');
}

export function drawEnd(ctx, world, state, time, won, campaignDone) {
  drawBoard(ctx, world, { ...state, screen: 'end', moveTiles: null, attackTiles: null, boardOffsetX: 205 }, time);
  ctx.fillStyle = won ? 'rgba(24,20,10,0.55)' : 'rgba(16,10,18,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = 'rgba(24,20,32,0.82)';
  roundRect(ctx, 340, 150, 600, 420, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(242,193,78,0.7)'; ctx.lineWidth = 1.8; ctx.stroke();
  const title = campaignDone ? 'THE EMBERS REST' : won ? 'VICTORY!' : 'THE COMPANY FALLS';
  text(ctx, campaignDone ? '🏆' : won ? '⚔️' : '🌑', 640, 238, '64px system-ui, sans-serif', '#fff', 'center');
  ctx.font = '900 52px Georgia, serif';
  ctx.textAlign = 'center';
  const grad = ctx.createLinearGradient(0, 250, 0, 310);
  grad.addColorStop(0, '#fff3b0'); grad.addColorStop(1, won ? '#e4572e' : '#8a8f98');
  ctx.fillStyle = grad;
  ctx.fillText(title, 640, 308);
  const sub = campaignDone
    ? 'The Ember Warden is ash. Emberford sleeps safe tonight.'
    : won ? `${world.level.name} is yours — cleared in ${world.round} rounds.`
      : `The raiders take ${world.level.name.split('· ')[1]}. Rise and try again.`;
  text(ctx, sub, 640, 348, 'italic 600 18px Georgia, serif', '#e8dcc4', 'center');
  const survivors = world.living('player').map((u) => `${u.name} ${u.hp} HP`).join('   ·   ') || 'No heroes standing';
  text(ctx, survivors, 640, 388, '600 15px system-ui, sans-serif', '#cdbfa5', 'center');
  state.buttons = [];
  const items = campaignDone
    ? [{ id: 'again', label: '↻ Play Again' }, { id: 'title', label: 'Title Screen' }]
    : won
      ? [{ id: 'next', label: '▶ Next Map' }, { id: 'title', label: 'Title Screen' }]
      : [{ id: 'retry', label: '↻ Retry Map' }, { id: 'title', label: 'Title Screen' }];
  items.forEach((item, i) => {
    const bw = 300, bh = 52, bx = 640 - bw / 2, by = 420 + i * 66;
    state.buttons.push({ ...item, x: bx, y: by, w: bw, h: bh });
    const hover = state.mouse.x >= bx && state.mouse.x <= bx + bw && state.mouse.y >= by && state.mouse.y <= by + bh;
    ctx.fillStyle = hover ? 'rgba(228,87,46,0.94)' : 'rgba(24,20,32,0.9)';
    roundRect(ctx, bx, by, bw, bh, 12); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.8; ctx.stroke();
    text(ctx, item.label, 640, by + 34, '700 19px system-ui, sans-serif', '#fff7e6', 'center');
  });
}
