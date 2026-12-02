// Verdant Vale — boot, game loop, gardener movement and action feedback.
// The world rules live in world.js; this file only moves pixels and time.

import { VIEW_W, VIEW_H, CAN_CAPACITY, cropById } from './config.js';
import {
  createWorld, advanceTime, applyTool, buySeed, sellAll, refillCan,
  produceValue,
} from './world.js';
import { draw, plotRect } from './render.js';
import { createInput, readMove } from './input.js';
import { sfx, setMuted, isMuted } from './sound.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7) || 7;
const world = createWorld(seed);
const view = {
  time: 0,
  mouse: { x: 0, y: 0 },
  hoverPlot: -1,
  showHelp: false,
  particles: [],
  floats: [],
  watering: null,
  wateringLoop: false,
  swing: 0,
};

let walkTarget = null;
let walkDone = null;
const WALK_SPEED = 240;

function addFloat(x, y, text, color = '#ffffff') {
  view.floats.push({ x, y, text, color, t: 0, life: 1.4 });
}

function splash(x, y, color, n = 10, spread = 46) {
  for (let i = 0; i < n; i++) {
    view.particles.push({
      x: x + (Math.random() - 0.5) * spread,
      y: y - Math.random() * 8,
      vx: (Math.random() - 0.5) * 30,
      vy: 40 + Math.random() * 60,
      r: 2 + Math.random() * 2.4,
      color,
      t: 0,
      life: 0.55 + Math.random() * 0.3,
    });
  }
}

function plotCenter(idx) {
  const r = plotRect(idx);
  return { x: r.cx, y: r.cy };
}

const actions = {
  start() {
    world.phase = 'play';
    sfx.pop();
  },
  togglePause() {
    if (world.phase === 'play') world.phase = 'paused';
    else if (world.phase === 'paused') world.phase = 'play';
  },
  toggleMute() {
    setMuted(!isMuted());
    addFloat(world.gardener.x, world.gardener.y - 52, isMuted() ? 'muted' : 'sound on', '#d9f2c8');
  },
  setTool(id) {
    world.tool = id;
    sfx.pop();
  },
  selectSeed(id) {
    world.selectedCrop = id;
    world.tool = 'seeds';
    sfx.pop();
  },
  buy(id) {
    const r = buySeed(world, id);
    if (r.ok) {
      sfx.buy();
      addFloat(world.gardener.x, world.gardener.y - 52, `+1 ${cropById(id).name} seed`, '#bfe8a8');
    } else {
      sfx.denied();
      addFloat(world.gardener.x, world.gardener.y - 52, 'not enough coins', '#ffb3a0');
    }
  },
  sell() {
    const before = produceValue(world);
    const r = sellAll(world);
    if (r.ok) {
      sfx.coin();
      addFloat(world.gardener.x, world.gardener.y - 56, `+${r.total} coins`, '#ffd94d');
      if (world.banner) sfx.fanfare();
    } else if (before === 0) {
      sfx.denied();
      addFloat(world.gardener.x, world.gardener.y - 52, 'basket is empty', '#ffb3a0');
    }
  },
  refill() {
    const r = refillCan(world);
    if (r.ok) {
      sfx.refill();
      addFloat(world.gardener.x, world.gardener.y - 52, 'can refilled', '#9fd8ff');
      splash(world.gardener.x, world.gardener.y - 20, '#8fd0ff', 8, 30);
    }
  },
  walkTo(x, y, done) {
    walkTarget = {
      x: Math.max(30, Math.min(950, x)),
      y: Math.max(120, Math.min(690, y)),
    };
    walkDone = done;
  },
  useTool(idx) {
    const r = applyTool(world, idx);
    const c = plotCenter(idx);
    if (!r.ok) {
      sfx.denied();
      const msg = {
        'locked': 'bed locked',
        'not-tillable': 'already worked',
        'not-tilled': 'till it first',
        'no-seeds': 'no seeds — buy some',
        'can-empty': 'can is empty — refill at the well',
        'nothing-to-water': 'nothing to water',
        'not-mature': 'not ripe yet',
      }[r.why] || 'cannot do that';
      addFloat(c.x, c.y - 30, msg, '#ffb3a0');
      return;
    }
    if (r.action === 'till') {
      sfx.till();
      view.swing = 0.001;
      splash(c.x, c.y + 16, '#a06a3d', 8, 40);
    } else if (r.action === 'plant') {
      sfx.plant();
      splash(c.x, c.y + 8, '#7ee787', 7, 34);
      addFloat(c.x, c.y - 30, `${cropById(world.selectedCrop).name} planted`, '#bfe8a8');
    } else if (r.action === 'water') {
      sfx.water();
      view.watering = { idx, t: 0 };
    } else if (r.action === 'harvest') {
      sfx.harvest();
      splash(c.x, c.y, '#ffd94d', 12, 44);
      addFloat(c.x, c.y - 34, `+1 ${cropById(r.cropId).name}`, '#ffe9a8');
    }
  },
};

const input = createInput(canvas, world, view, actions);

function stepGardener(dt) {
  const g = world.gardener;
  const move = readMove(input.keys);
  if (move.dx !== 0 || move.dy !== 0) {
    walkTarget = null;
    walkDone = null;
    g.x += move.dx * WALK_SPEED * dt;
    g.y += move.dy * WALK_SPEED * dt;
    if (move.dx !== 0) g.dir = move.dx > 0 ? 1 : -1;
    g.moving = true;
  } else if (walkTarget) {
    const dx = walkTarget.x - g.x;
    const dy = walkTarget.y - g.y;
    const d = Math.hypot(dx, dy);
    if (d < 6) {
      g.moving = false;
      const done = walkDone;
      walkTarget = null;
      walkDone = null;
      if (done) done();
    } else {
      const step = Math.min(d, WALK_SPEED * dt);
      g.x += (dx / d) * step;
      g.y += (dy / d) * step;
      if (dx !== 0) g.dir = dx > 0 ? 1 : -1;
      g.moving = true;
    }
  } else {
    g.moving = false;
  }
  g.x = Math.max(26, Math.min(952, g.x));
  g.y = Math.max(118, Math.min(692, g.y));
}

function stepFx(dt) {
  if (view.swing > 0) {
    view.swing += dt * 2.4;
    if (view.swing >= 1) view.swing = 0;
  }
  if (view.watering) {
    view.watering.t += dt;
    const c = plotCenter(view.watering.idx);
    const gx = world.gardener.x + world.gardener.dir * 34;
    const gy = world.gardener.y - 8;
    for (let i = 0; i < 5; i++) {
      view.particles.push({
        x: gx + (Math.random() - 0.5) * 12,
        y: gy,
        vx: (c.x - gx) * 1.7 + (Math.random() - 0.5) * 30,
        vy: 36 + Math.random() * 46,
        r: 2.2 + Math.random() * 2,
        color: '#6ec3ff',
        t: 0,
        life: 0.62,
      });
    }
    if (view.watering.t > 0.95) {
      view.watering = view.wateringLoop ? { idx: view.watering.idx, t: 0 } : null;
    }
  }
  for (const p of view.particles) {
    p.t += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 260 * dt;
  }
  view.particles = view.particles.filter((p) => p.t < p.life);
  for (const f of view.floats) f.t += dt;
  view.floats = view.floats.filter((f) => f.t < f.life);
}

let last = performance.now();
function frame(now) {
  // Clamp dt hard: headless rAF timestamps can jitter backwards, and a
  // negative or huge step must never fake a day rollover.
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
  last = now;
  view.time += dt;
  if (world.phase === 'play') {
    advanceTime(world, dt);
    stepGardener(dt);
  }
  stepFx(dt);
  draw(ctx, world, view);
  requestAnimationFrame(frame);
}

const shotName = params.get('shot');
if (shotName) {
  stageShot(shotName, world, view);
}
window.__game = { world, view, actions };
requestAnimationFrame(frame);
