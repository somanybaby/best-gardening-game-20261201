// Verdant Vale — screenshot staging. Each shot drives the real rules
// (till / plant / water / harvest / advanceTime) to a named moment, so the
// screenshots are honest renders of actual gameplay states.

import { DAY_SECONDS, CAN_CAPACITY } from './config.js';
import {
  till, plant, water, refillCan, harvest, buySeed, sellAll, advanceTime, applyTool,
} from './world.js';
import { plotRect } from './render.js';

function waterAll(world) {
  for (let i = 0; i < world.plots.length; i++) {
    if (world.plots[i].state === 'growing') {
      if (world.canWater <= 0) refillCan(world);
      water(world, i);
    }
  }
}

function growDays(world, n) {
  for (let d = 0; d < n; d++) {
    waterAll(world);
    advanceTime(world, DAY_SECONDS);
  }
}

function plantRow(world, row, cropId, count = 6) {
  for (let c = 0; c < count; c++) {
    const idx = row * 6 + c;
    till(world, idx);
    if ((world.seeds[cropId] || 0) <= 0) buySeed(world, cropId);
    plant(world, idx, cropId);
  }
}

function placeGardener(world, idx, tool) {
  const r = plotRect(idx);
  world.gardener.x = r.cx - 6;
  world.gardener.y = r.y + r.h + 36;
  world.gardener.dir = 1;
  world.tool = tool;
}

function base(world, dayTime = 7) {
  world.phase = 'play';
  world.dayTime = dayTime;
  world.banner = null;
}

export const SHOTS = {
  spring(world, view) {
    base(world);
    plantRow(world, 0, 'carrot');
    growDays(world, 1); // day 2: carrots sprouting
    plantRow(world, 1, 'wheat');
    plantRow(world, 2, 'sunflower', 4);
    growDays(world, 1); // day 3: carrots mature, wheat growing, sunflowers sprouting
    waterAll(world);
    world.dayTime = 7;
    placeGardener(world, 8, 'can');
    view.watering = { idx: 8, t: 0.3 };
    view.wateringLoop = true;
    world.log = ['Carrot is ready to harvest!', 'A new season: Spring.', 'Welcome to Verdant Vale!'];
  },

  water(world, view) {
    base(world);
    plantRow(world, 0, 'tomato');
    plantRow(world, 1, 'carrot');
    growDays(world, 2); // day 3: carrots mature, tomatoes sprouting
    harvest(world, 6);
    harvest(world, 7);
    plantRow(world, 2, 'berry', 4);
    growDays(world, 1); // day 4
    waterAll(world);
    world.canWater = 3;
    world.dayTime = 9;
    placeGardener(world, 2, 'can');
    view.watering = { idx: 2, t: 0.45 };
    view.wateringLoop = true;
    world.log = ['Watering the tomatoes.', 'Harvested a Carrot!', 'Berry seeds planted.'];
  },

  summer(world, view) {
    base(world);
    plantRow(world, 0, 'carrot');
    plantRow(world, 1, 'wheat');
    growDays(world, 3); // day 4
    for (let i = 0; i < 6; i++) harvest(world, i);
    sellAll(world); // bank the carrots to fund summer seeds
    plantRow(world, 0, 'tomato');
    plantRow(world, 2, 'sunflower');
    growDays(world, 3); // day 7
    for (let i = 6; i < 12; i++) harvest(world, i);
    sellAll(world);
    plantRow(world, 1, 'pumpkin', 4);
    growDays(world, 2); // day 9: summer day 2, tomatoes + sunflowers mature
    harvest(world, 0);
    harvest(world, 1);
    waterAll(world);
    world.dayTime = 8;
    placeGardener(world, 3, 'basket');
    world.log = ['Tomato is ready to harvest!', 'A new season: Summer.', 'Sold 6 produce for 48 coins.'];
  },

  autumn(world, view) {
    base(world);
    plantRow(world, 0, 'carrot');
    plantRow(world, 1, 'wheat');
    growDays(world, 3);
    for (let i = 0; i < 12; i++) harvest(world, i);
    plantRow(world, 0, 'tomato');
    plantRow(world, 1, 'sunflower');
    plantRow(world, 2, 'berry', 4);
    growDays(world, 4); // day 8
    for (let i = 0; i < 16; i++) harvest(world, i);
    sellAll(world); // bank the summer harvest: unlocks bed row 4
    plantRow(world, 0, 'pumpkin');
    plantRow(world, 1, 'wheat');
    growDays(world, 6); // day 14: autumn begins
    plantRow(world, 2, 'carrot', 4);
    growDays(world, 2); // day 16: pumpkins mature in autumn
    harvest(world, 0);
    harvest(world, 6);
    plantRow(world, 3, 'wheat'); // fresh row-4 beds, just sprouting
    waterAll(world);
    world.dayTime = 10;
    placeGardener(world, 2, 'basket');
    world.log = ['Pumpkin is ready to harvest!', 'A new season: Autumn.', 'A new row of beds is ready!'];
  },
};

export function stageShot(name, world, view) {
  const fn = SHOTS[name];
  if (!fn) return false;
  fn(world, view);
  return true;
}

export { applyTool, CAN_CAPACITY };
