// Verdant Vale — pure game logic. No browser calls, no clock, no Math.random:
// the same seed and the same actions always produce the same garden, so the
// rules can be unit-tested in Node and screenshot staging is reproducible.

import {
  COLS, ROWS_MAX, ROWS_START, DAY_SECONDS, CAN_CAPACITY, START_COINS,
  UNLOCK_ROW_EARNED, MILESTONES, CROPS, START_SEEDS,
  cropById, seasonOf, growthRate,
} from './config.js';
import { makeRng, rngRange } from './random.js';

// Plot states: 'wild' (untilled grass), 'tilled' (bare soil), 'growing',
// 'mature', 'withered' (dead, hoe to clear).
export function createWorld(seed = 7) {
  const rng = makeRng(seed);
  const plots = [];
  for (let i = 0; i < COLS * ROWS_MAX; i++) {
    plots.push({
      state: 'wild',
      cropId: null,
      growth: 0, // 0..1 progress to mature
      watered: false, // watered today
      dryDays: 0, // consecutive days without water
      wilted: false,
      deco: rng(), // per-plot decoration seed (stable)
    });
  }
  const seeds = {};
  for (const c of CROPS) seeds[c.id] = START_SEEDS[c.id] || 0;
  const produce = {};
  for (const c of CROPS) produce[c.id] = 0;

  // Fixed decorations (grass tufts, flowers, stones) around the beds.
  const deco = [];
  for (let i = 0; i < 90; i++) {
    deco.push({
      kind: i % 5 === 0 ? 'flower' : i % 7 === 0 ? 'stone' : 'tuft',
      x: rngRange(rng, 20, 980),
      y: rngRange(rng, 96, 700),
      s: rngRange(rng, 0.7, 1.3),
      hue: rng(),
    });
  }

  return {
    seed,
    phase: 'title', // 'title' | 'play' | 'paused'
    day: 1,
    dayTime: 0, // seconds into the current day
    coins: START_COINS,
    earned: 0, // lifetime coins earned from sales
    harvested: 0, // lifetime crops harvested
    rowsUnlocked: ROWS_START,
    plots,
    seeds,
    produce,
    canWater: CAN_CAPACITY,
    tool: 'hoe',
    selectedCrop: 'carrot',
    milestoneIdx: 0,
    banner: null, // { text, t } transient celebration banner
    log: [],
    deco,
    gardener: { x: 480, y: 560, dir: 1, moving: false },
    stats: { planted: 0, watered: 0, sold: 0 },
  };
}

export function plotAt(world, idx) {
  return world.plots[idx];
}

export function plotUsable(world, idx) {
  const row = Math.floor(idx / COLS);
  return row < world.rowsUnlocked;
}

// Growth stage 0 seed, 1 sprout, 2 growing, 3 mature.
export function plotStage(plot) {
  if (plot.state === 'mature') return 3;
  if (plot.state !== 'growing') return -1;
  if (plot.growth < 0.34) return 0;
  if (plot.growth < 0.67) return 1;
  return 2;
}

function say(world, text) {
  world.log.unshift(text);
  if (world.log.length > 5) world.log.pop();
}

export function till(world, idx) {
  const p = plotAt(world, idx);
  if (!plotUsable(world, idx)) return { ok: false, why: 'locked' };
  if (p.state === 'wild' || p.state === 'withered') {
    p.state = 'tilled';
    p.cropId = null;
    p.growth = 0;
    p.dryDays = 0;
    p.wilted = false;
    p.watered = false;
    return { ok: true, action: 'till' };
  }
  return { ok: false, why: 'not-tillable' };
}

export function plant(world, idx, cropId) {
  const p = plotAt(world, idx);
  if (!plotUsable(world, idx)) return { ok: false, why: 'locked' };
  if (p.state !== 'tilled') return { ok: false, why: 'not-tilled' };
  if ((world.seeds[cropId] || 0) <= 0) return { ok: false, why: 'no-seeds' };
  world.seeds[cropId] -= 1;
  p.state = 'growing';
  p.cropId = cropId;
  p.growth = 0;
  p.watered = false;
  p.dryDays = 0;
  p.wilted = false;
  world.stats.planted += 1;
  return { ok: true, action: 'plant' };
}

export function water(world, idx) {
  const p = plotAt(world, idx);
  if (!plotUsable(world, idx)) return { ok: false, why: 'locked' };
  if (world.canWater <= 0) return { ok: false, why: 'can-empty' };
  if (p.state !== 'growing' && p.state !== 'tilled' && p.state !== 'mature') {
    return { ok: false, why: 'nothing-to-water' };
  }
  world.canWater -= 1;
  p.watered = true;
  p.dryDays = 0;
  p.wilted = false;
  world.stats.watered += 1;
  return { ok: true, action: 'water' };
}

export function refillCan(world) {
  if (world.canWater >= CAN_CAPACITY) return { ok: false, why: 'can-full' };
  world.canWater = CAN_CAPACITY;
  return { ok: true, action: 'refill' };
}

export function harvest(world, idx) {
  const p = plotAt(world, idx);
  if (p.state !== 'mature') return { ok: false, why: 'not-mature' };
  const crop = cropById(p.cropId);
  world.produce[crop.id] += 1;
  world.harvested += 1;
  p.state = 'tilled';
  p.cropId = null;
  p.growth = 0;
  p.watered = false;
  p.dryDays = 0;
  say(world, `Harvested a ${crop.name}!`);
  return { ok: true, action: 'harvest', cropId: crop.id };
}

export function buySeed(world, cropId) {
  const crop = cropById(cropId);
  if (world.coins < crop.seedCost) return { ok: false, why: 'no-coins' };
  world.coins -= crop.seedCost;
  world.seeds[cropId] += 1;
  return { ok: true, action: 'buy', cropId };
}

export function sellAll(world) {
  let total = 0;
  let count = 0;
  for (const c of CROPS) {
    const n = world.produce[c.id] || 0;
    if (n > 0) {
      total += n * c.sellPrice;
      count += n;
      world.produce[c.id] = 0;
    }
  }
  if (count === 0) return { ok: false, why: 'nothing-to-sell' };
  world.coins += total;
  world.earned += total;
  world.stats.sold += count;
  say(world, `Sold ${count} produce for ${total} coins.`);
  checkProgress(world);
  return { ok: true, action: 'sell', total, count };
}

function checkProgress(world) {
  if (world.rowsUnlocked < ROWS_MAX && world.earned >= UNLOCK_ROW_EARNED) {
    world.rowsUnlocked = ROWS_MAX;
    world.banner = { text: 'New bed row unlocked!', t: 4 };
    say(world, 'A new row of beds is ready!');
  }
  while (world.milestoneIdx < MILESTONES.length && world.earned >= MILESTONES[world.milestoneIdx]) {
    const m = MILESTONES[world.milestoneIdx];
    world.milestoneIdx += 1;
    world.banner = { text: `Garden milestone: ${m} coins earned!`, t: 4 };
  }
}

// Advance game time. Growth accrues continuously; day rollover resets watering
// and applies dry-day wilting.
export function advanceTime(world, dt) {
  if (world.phase !== 'play') return;
  const season = seasonOf(world.day);
  for (const p of world.plots) {
    if (p.state !== 'growing') continue;
    const crop = cropById(p.cropId);
    const perDay = growthRate(crop, season) / crop.growDays;
    const waterBoost = p.watered ? 1 : 0.35;
    const wiltFactor = p.wilted ? 0.25 : 1;
    p.growth += (dt / DAY_SECONDS) * perDay * waterBoost * wiltFactor;
    if (p.growth >= 1) {
      p.growth = 1;
      p.state = 'mature';
      say(world, `${crop.name} is ready to harvest!`);
    }
  }
  world.dayTime += dt;
  while (world.dayTime >= DAY_SECONDS) {
    world.dayTime -= DAY_SECONDS;
    endDay(world);
  }
  if (world.banner) {
    world.banner.t -= dt;
    if (world.banner.t <= 0) world.banner = null;
  }
}

function endDay(world) {
  for (const p of world.plots) {
    if (p.state === 'growing') {
      if (p.watered) {
        p.dryDays = 0;
        p.wilted = false;
      } else {
        p.dryDays += 1;
        if (p.dryDays >= 4) {
          p.state = 'withered';
          say(world, 'A crop withered from thirst.');
        } else if (p.dryDays >= 2) {
          p.wilted = true;
        }
      }
    }
    p.watered = false;
  }
  world.day += 1;
  const s = seasonOf(world.day);
  if ((world.day - 1) % 7 === 0 && world.day > 1) {
    world.banner = { text: `${s.name} has arrived!`, t: 4 };
    say(world, `A new season: ${s.name}.`);
  }
}

// Apply the currently selected tool to a plot (single entry point for input).
export function applyTool(world, idx) {
  switch (world.tool) {
    case 'hoe': return till(world, idx);
    case 'seeds': return plant(world, idx, world.selectedCrop);
    case 'can': return water(world, idx);
    case 'basket': return harvest(world, idx);
    default: return { ok: false, why: 'no-tool' };
  }
}

export function produceCount(world) {
  return CROPS.reduce((sum, c) => sum + (world.produce[c.id] || 0), 0);
}

export function produceValue(world) {
  return CROPS.reduce((sum, c) => sum + (world.produce[c.id] || 0) * c.sellPrice, 0);
}
