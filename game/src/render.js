// Verdant Vale — Canvas 2D renderer. Draws the whole scene from world state:
// sky and season light, soil beds with crops at every growth stage, the
// gardener (watering can in hand when the can is selected), the well, and a
// HUD with coins, the season calendar, tools, seed and harvest inventories.

import {
  VIEW_W, VIEW_H, COLS, ROWS_MAX, PLOT, PLOT_GAP, GRID_X, GRID_Y,
  DAY_SECONDS, SEASON_DAYS, CAN_CAPACITY, CROPS, TOOLS, SEASONS,
  cropById, seasonOf, dayInSeason, growthRate,
} from './config.js';
import { plotStage, plotUsable, produceCount, produceValue } from './world.js';

export const PANEL_X = 972;
export const WELL = { x: 806, y: 586, r: 44 };
export const STALL = { x: 812, y: 150, w: 132, h: 96 };

export function plotRect(idx) {
  const col = idx % COLS;
  const row = Math.floor(idx / COLS);
  return {
    x: GRID_X + col * (PLOT + PLOT_GAP),
    y: GRID_Y + row * (PLOT + PLOT_GAP),
    w: PLOT,
    h: PLOT,
    cx: GRID_X + col * (PLOT + PLOT_GAP) + PLOT / 2,
    cy: GRID_Y + row * (PLOT + PLOT_GAP) + PLOT / 2,
  };
}

export function plotAtPoint(x, y) {
  for (let i = 0; i < COLS * ROWS_MAX; i++) {
    const r = plotRect(i);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return i;
  }
  return -1;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, align = 'left', weight = '600') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Trebuchet MS", "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

// Sun position 0..1 across the day; used for sky tint and shadows.
function sunT(world) {
  return Math.min(1, world.dayTime / DAY_SECONDS);
}

function drawSky(ctx, world) {
  const season = seasonOf(world.day);
  const t = sunT(world);
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, season.sky[0]);
  g.addColorStop(0.35, season.sky[1]);
  g.addColorStop(0.36, season.ground);
  g.addColorStop(1, shade(season.ground, -18));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // sun with a soft halo, arcing across the sky
  const sx = 120 + t * 720;
  const sy = 150 - Math.sin(t * Math.PI) * 96;
  const halo = ctx.createRadialGradient(sx, sy, 4, sx, sy, 90);
  halo.addColorStop(0, 'rgba(255,236,160,0.85)');
  halo.addColorStop(1, 'rgba(255,236,160,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sx - 90, sy - 90, 180, 180);
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(sx, sy, 22, 0, Math.PI * 2);
  ctx.fill();

  // drifting clouds (positions from a fixed table, drift by view time)
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  const clouds = [[180, 60], [430, 44], [660, 70], [880, 50]];
  for (const [cx, cy] of clouds) {
    const x = ((cx + world.dayTime * 6) % 1100) - 60;
    blob(ctx, x, cy, 34);
    blob(ctx, x + 30, cy + 6, 24);
    blob(ctx, x - 30, cy + 7, 22);
  }

  // distant hedge line
  ctx.fillStyle = shade(season.ground, -34);
  ctx.fillRect(0, 238, VIEW_W, 26);
  ctx.fillStyle = shade(season.ground, -22);
  for (let x = 6; x < VIEW_W; x += 46) {
    ctx.beginPath();
    ctx.arc(x, 240, 17, Math.PI, 0);
    ctx.fill();
  }
}

function blob(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + amt));
  const b = Math.max(0, Math.min(255, (n & 0xff) + amt));
  return `rgb(${r},${g},${b})`;
}

function drawDeco(ctx, world) {
  const season = seasonOf(world.day);
  for (const d of world.deco) {
    if (d.x > GRID_X - 8 && d.x < GRID_X + COLS * (PLOT + PLOT_GAP) + 8 &&
        d.y > GRID_Y - 8 && d.y < GRID_Y + ROWS_MAX * (PLOT + PLOT_GAP) + 8) continue;
    if (d.kind === 'tuft') {
      ctx.strokeStyle = shade(season.ground, -40);
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(d.x + i * 3, d.y);
        ctx.lineTo(d.x + i * 5, d.y - 9 * d.s);
        ctx.stroke();
      }
    } else if (d.kind === 'flower') {
      const colors = ['#ff9ecb', '#ffd94d', '#ffffff', '#c39bff'];
      ctx.fillStyle = colors[Math.floor(d.hue * colors.length)];
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        blob(ctx, d.x + Math.cos(a) * 4 * d.s, d.y + Math.sin(a) * 4 * d.s, 3 * d.s);
      }
      ctx.fillStyle = '#ffdf6b';
      blob(ctx, d.x, d.y, 2.4 * d.s);
    } else {
      ctx.fillStyle = 'rgba(120,125,130,0.8)';
      ctx.beginPath();
      ctx.ellipse(d.x, d.y, 7 * d.s, 4.5 * d.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawBed(ctx, world, idx, view) {
  const r = plotRect(idx);
  const p = world.plots[idx];
  const usable = plotUsable(world, idx);
  const season = seasonOf(world.day);

  // wooden frame
  ctx.fillStyle = usable ? '#8a5a33' : '#6f6a5e';
  rr(ctx, r.x - 5, r.y - 5, r.w + 10, r.h + 10, 10);
  ctx.fill();
  ctx.fillStyle = usable ? '#a06a3d' : '#7d786c';
  rr(ctx, r.x - 5, r.y - 5, r.w + 10, 8, 4);
  ctx.fill();

  // soil
  const soil = p.state === 'wild' ? shade(season.ground, -8)
    : p.watered ? '#5d3d22' : '#7a5230';
  ctx.fillStyle = soil;
  rr(ctx, r.x, r.y, r.w, r.h, 7);
  ctx.fill();

  if (p.state === 'wild') {
    ctx.strokeStyle = shade(season.ground, -46);
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const gx = r.x + 14 + i * 16 + p.deco * 6;
      ctx.beginPath();
      ctx.moveTo(gx, r.y + r.h - 12);
      ctx.lineTo(gx + 3, r.y + r.h - 30 - (i % 3) * 5);
      ctx.stroke();
    }
  } else {
    // furrows
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 3;
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(r.x + 8, r.y + i * 23);
      ctx.lineTo(r.x + r.w - 8, r.y + i * 23);
      ctx.stroke();
    }
    if (p.watered && p.state !== 'withered') {
      ctx.fillStyle = 'rgba(90,160,255,0.16)';
      rr(ctx, r.x, r.y, r.w, r.h, 7);
      ctx.fill();
    }
  }

  if (!usable) {
    ctx.fillStyle = 'rgba(40,40,40,0.28)';
    rr(ctx, r.x, r.y, r.w, r.h, 7);
    ctx.fill();
    text(ctx, 'LOCKED', r.cx, r.cy - 8, 13, '#f2ead8', 'center', '700');
    text(ctx, 'earn 200 to open', r.cx, r.cy + 12, 11, '#f2ead8', 'center');
    return;
  }

  if (p.state === 'growing' || p.state === 'mature') {
    drawCrop(ctx, p, r, view);
    // growth bar
    const bw = r.w - 20;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    rr(ctx, r.x + 10, r.y + r.h - 14, bw, 6, 3);
    ctx.fill();
    ctx.fillStyle = p.state === 'mature' ? '#ffd94d' : '#7ee787';
    rr(ctx, r.x + 10, r.y + r.h - 14, bw * Math.min(1, p.growth), 6, 3);
    ctx.fill();
    if (p.state === 'mature') {
      const pulse = 0.6 + 0.4 * Math.sin(view.time * 4 + idx);
      ctx.fillStyle = `rgba(255,217,77,${0.75 * pulse})`;
      star(ctx, r.x + r.w - 16, r.y + 14, 7);
    }
  } else if (p.state === 'withered') {
    ctx.strokeStyle = '#8a7a4a';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const gx = r.x + 24 + i * 22;
      ctx.beginPath();
      ctx.moveTo(gx, r.y + 70);
      ctx.quadraticCurveTo(gx + 4, r.y + 48, gx + 12, r.y + 44);
      ctx.stroke();
    }
    text(ctx, 'withered', r.cx, r.y + 18, 11, '#e8dcc0', 'center');
  }

  if (view.hoverPlot === idx) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    rr(ctx, r.x - 7, r.y - 7, r.w + 14, r.h + 14, 12);
    ctx.stroke();
  }
}

function star(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function drawCrop(ctx, p, r, view) {
  const crop = cropById(p.cropId);
  const stage = plotStage(p);
  const wilt = p.wilted ? 0.55 : 1;
  const sway = Math.sin(view.time * 1.6 + p.deco * 9) * 1.6;
  const spots = [
    [r.cx - 24, r.cy + 16], [r.cx, r.cy + 22], [r.cx + 24, r.cy + 16],
    [r.cx - 13, r.cy - 8], [r.cx + 13, r.cy - 8],
  ];

  if (stage === 0) {
    // seeds: little mounds with a first green tip
    for (const [x, y] of spots) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(x, y, 9, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = crop.leaf;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + sway * 0.4, y - 7);
      ctx.stroke();
    }
    return;
  }

  for (const [x, y] of spots) {
    drawPlant(ctx, crop, stage, x + sway * (stage * 0.4), y, wilt);
  }
}

function drawPlant(ctx, crop, stage, x, y, wilt) {
  const h = [0, 16, 30, 44][stage] * wilt;
  ctx.strokeStyle = crop.leaf;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - h);
  ctx.stroke();
  // leaves
  ctx.fillStyle = crop.leaf;
  leaf(ctx, x, y - h * 0.55, -1, stage);
  leaf(ctx, x, y - h * 0.8, 1, stage);
  if (stage === 1) return;

  if (crop.id === 'carrot') {
    if (stage === 3) {
      ctx.fillStyle = crop.color;
      ctx.beginPath();
      ctx.ellipse(x, y - 3, 7, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (crop.id === 'wheat') {
    ctx.strokeStyle = crop.color;
    ctx.lineWidth = 2.4;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(x, y - h);
      ctx.lineTo(x + i * 5, y - h - 12);
      ctx.stroke();
      ctx.fillStyle = crop.color;
      ctx.beginPath();
      ctx.ellipse(x + i * 5, y - h - 14, 3, 6, i * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (crop.id === 'sunflower') {
    const rad = stage === 3 ? 13 : 7;
    ctx.fillStyle = crop.color;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * rad * 0.8, y - h + Math.sin(a) * rad * 0.8, rad * 0.42, rad * 0.24, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#7a4a21';
    blob(ctx, x, y - h, rad * 0.52);
  } else if (crop.id === 'tomato') {
    if (stage === 3) {
      ctx.fillStyle = crop.color;
      blob(ctx, x - 7, y - h * 0.6, 6);
      blob(ctx, x + 7, y - h * 0.78, 6.5);
      blob(ctx, x + 1, y - h * 0.4, 5.4);
    } else {
      ctx.fillStyle = '#a8d97c';
      blob(ctx, x + 5, y - h * 0.7, 4);
    }
  } else if (crop.id === 'berry') {
    ctx.fillStyle = crop.leaf;
    blob(ctx, x, y - h * 0.7, 12);
    blob(ctx, x - 9, y - h * 0.5, 9);
    blob(ctx, x + 9, y - h * 0.5, 9);
    if (stage === 3) {
      ctx.fillStyle = crop.color;
      blob(ctx, x - 6, y - h * 0.62, 3.6);
      blob(ctx, x + 5, y - h * 0.8, 3.6);
      blob(ctx, x + 9, y - h * 0.45, 3.2);
      blob(ctx, x - 11, y - h * 0.4, 3.2);
    }
  } else if (crop.id === 'pumpkin') {
    if (stage === 3) {
      ctx.fillStyle = crop.color;
      ctx.beginPath();
      ctx.ellipse(x, y - 8, 15, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(160,80,10,0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y - 8, 7, 10.4, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = crop.leaf;
      ctx.fillRect(x - 2, y - 22, 4, 5);
    } else {
      ctx.fillStyle = '#f5c04a';
      blob(ctx, x, y - h * 0.85, 5);
    }
  }
}

function leaf(ctx, x, y, dir, stage) {
  const s = 5 + stage * 2.2;
  ctx.beginPath();
  ctx.ellipse(x + dir * s * 0.8, y, s, s * 0.45, dir * -0.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawWell(ctx) {
  const { x, y, r } = WELL;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.72, r * 1.05, r * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9aa3ab';
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5d7f9e';
  ctx.beginPath();
  ctx.ellipse(x, y - 3, r * 0.78, r * 0.44, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8fd0ff';
  ctx.beginPath();
  ctx.ellipse(x - 8, y - 6, r * 0.4, r * 0.18, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(x - r - 4, y - 58, 7, 62);
  ctx.fillRect(x + r - 3, y - 58, 7, 62);
  ctx.fillStyle = '#a33b2e';
  ctx.beginPath();
  ctx.moveTo(x - r - 14, y - 56);
  ctx.lineTo(x, y - 82);
  ctx.lineTo(x + r + 14, y - 56);
  ctx.closePath();
  ctx.fill();
  text(ctx, 'WELL', x, y + r + 14, 12, '#33512a', 'center', '700');
  text(ctx, 'click: refill can', x, y + r + 30, 11, '#33512a', 'center');
}

function drawStall(ctx, world) {
  const { x, y, w, h } = STALL;
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.fillRect(x + 4, y + h - 6, w, 10);
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(x, y + 26, w, h - 26);
  ctx.fillStyle = '#6e4525';
  ctx.fillRect(x, y + 26, w, 8);
  // striped awning
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? '#f2ead8' : '#e64533';
    ctx.fillRect(x - 6 + i * ((w + 12) / 6), y, (w + 12) / 6, 24);
  }
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(x + 6, y + 24, 6, 14);
  ctx.fillRect(x + w - 12, y + 24, 6, 14);
  // crates of produce on the counter
  const n = produceCount(world);
  for (let i = 0; i < Math.min(3, n); i++) {
    const cx = x + 22 + i * 40;
    ctx.fillStyle = '#b07a3f';
    ctx.fillRect(cx - 15, y + 44, 30, 16);
    ctx.fillStyle = CROPS[i % CROPS.length].color;
    blob(ctx, cx - 7, y + 44, 6);
    blob(ctx, cx + 3, y + 42, 6.5);
    blob(ctx, cx + 11, y + 45, 5.4);
  }
  text(ctx, 'MARKET', x + w / 2, y + h + 14, 12, '#33512a', 'center', '700');
  text(ctx, n > 0 ? `click: sell all (${produceValue(world)}c)` : 'sell harvest here', x + w / 2, y + h + 30, 11, '#33512a', 'center');
}

function drawGardener(ctx, world, view) {
  const g = world.gardener;
  const bob = g.moving ? Math.abs(Math.sin(view.time * 11)) * 3 : Math.sin(view.time * 2) * 0.8;
  const x = g.x;
  const y = g.y - bob;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(g.x, g.y + 26, 17, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // legs
  ctx.fillStyle = '#4a6b8a';
  const step = g.moving ? Math.sin(view.time * 11) * 5 : 0;
  ctx.fillRect(x - 9, y + 8, 7, 16 + step * 0.4);
  ctx.fillRect(x + 2, y + 8, 7, 16 - step * 0.4);
  // boots
  ctx.fillStyle = '#5d3d22';
  ctx.fillRect(x - 10, y + 22 + step * 0.4, 9, 5);
  ctx.fillRect(x + 1, y + 22 - step * 0.4, 9, 5);
  // body (overalls + shirt)
  ctx.fillStyle = '#f2b04a';
  rr(ctx, x - 12, y - 16, 24, 16, 5);
  ctx.fill();
  ctx.fillStyle = '#4a6b8a';
  rr(ctx, x - 11, y - 6, 22, 16, 4);
  ctx.fill();
  // head
  ctx.fillStyle = '#f6c79b';
  blob(ctx, x, y - 26, 11);
  // straw hat
  ctx.fillStyle = '#e8c24a';
  ctx.beginPath();
  ctx.ellipse(x, y - 33, 19, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x, y - 37, 10, 6, 0, Math.PI, 0);
  ctx.fill();
  // face
  ctx.fillStyle = '#333';
  blob(ctx, x - 4 + g.dir * 2, y - 26, 1.5);
  blob(ctx, x + 4 + g.dir * 2, y - 26, 1.5);
  ctx.strokeStyle = '#333';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(x + g.dir * 2, y - 22, 3.4, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  const handX = x + g.dir * 16;
  const handY = y - 4;
  // arm to the tool
  ctx.strokeStyle = '#f6c79b';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x + g.dir * 9, y - 10);
  ctx.lineTo(handX, handY);
  ctx.stroke();

  if (world.tool === 'can') drawCan(ctx, handX, handY, view.watering ? 0.7 : 0.12);
  else if (world.tool === 'hoe') drawHoe(ctx, handX, handY, view.swing ? Math.sin(view.swing * Math.PI) * 0.7 : 0);
  else if (world.tool === 'basket') drawBasket(ctx, handX, handY, world);
  else drawSeedPouch(ctx, handX, handY, world);
}

function drawCan(ctx, x, y, tilt) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.fillStyle = '#3f8fd2';
  rr(ctx, -4, -6, 20, 16, 4);
  ctx.fill();
  ctx.fillStyle = '#2f74ad';
  ctx.fillRect(14, -3, 10, 5); // spout
  ctx.beginPath();
  ctx.ellipse(26, -1, 4, 5.5, 0, 0, Math.PI * 2); // rose head
  ctx.fill();
  ctx.strokeStyle = '#2f74ad';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(4, -8, 7, Math.PI, 0); // handle
  ctx.stroke();
  ctx.restore();
}

function drawHoe(ctx, x, y, swing) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.5 + swing);
  ctx.strokeStyle = '#8a5a33';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(14, 20);
  ctx.stroke();
  ctx.fillStyle = '#9aa3ab';
  ctx.fillRect(9, 18, 14, 5);
  ctx.restore();
}

function drawBasket(ctx, x, y, world) {
  ctx.fillStyle = '#b07a3f';
  ctx.beginPath();
  ctx.moveTo(x - 11, y);
  ctx.lineTo(x + 13, y);
  ctx.lineTo(x + 9, y + 13);
  ctx.lineTo(x - 7, y + 13);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#8a5a33';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(x + 1, y, 10, Math.PI, 0);
  ctx.stroke();
  if (produceCount(world) > 0) {
    ctx.fillStyle = '#e64533';
    blob(ctx, x - 3, y - 2, 4.4);
    ctx.fillStyle = '#ffd94d';
    blob(ctx, x + 5, y - 3, 4.2);
  }
}

function drawSeedPouch(ctx, x, y, world) {
  const crop = cropById(world.selectedCrop);
  ctx.fillStyle = '#c9a86a';
  rr(ctx, x - 7, y - 2, 16, 14, 4);
  ctx.fill();
  ctx.fillStyle = crop.color;
  blob(ctx, x + 1, y + 4, 4.4);
  ctx.fillStyle = crop.leaf;
  blob(ctx, x + 5, y - 1, 3);
}

function drawParticles(ctx, view) {
  for (const p of view.particles) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    blob(ctx, p.x, p.y, p.r);
  }
  ctx.globalAlpha = 1;
  for (const f of view.floats) {
    ctx.globalAlpha = Math.max(0, 1 - f.t / f.life);
    text(ctx, f.text, f.x, f.y - f.t * 34, 16, f.color, 'center', '800');
  }
  ctx.globalAlpha = 1;
}

function drawCalendar(ctx, world) {
  const season = seasonOf(world.day);
  const dis = dayInSeason(world.day);
  const x0 = 470;
  const w = 118;
  SEASONS.forEach((s, i) => {
    const x = x0 + i * (w + 6);
    const active = s.id === season.id;
    ctx.fillStyle = active ? '#fff7dd' : 'rgba(255,255,255,0.45)';
    rr(ctx, x, 10, w, 44, 8);
    ctx.fill();
    if (active) {
      ctx.strokeStyle = '#e8a33c';
      ctx.lineWidth = 2.4;
      rr(ctx, x, 10, w, 44, 8);
      ctx.stroke();
    }
    text(ctx, s.name, x + w / 2, 24, 14, active ? '#7a4a10' : '#5a6b52', 'center', '800');
    for (let d = 0; d < SEASON_DAYS; d++) {
      const px = x + 14 + d * 14;
      ctx.fillStyle = active && d < dis ? '#e8a33c' : 'rgba(90,107,82,0.35)';
      blob(ctx, px, 43, 3.6);
    }
  });
}

function drawTopBar(ctx, world) {
  ctx.fillStyle = 'rgba(43,66,35,0.92)';
  ctx.fillRect(0, 0, VIEW_W, 64);
  ctx.fillStyle = '#ffd94d';
  blob(ctx, 30, 32, 11);
  text(ctx, 'c', 30, 33, 14, '#8a5a00', 'center', '900');
  text(ctx, `${world.coins}`, 50, 32, 22, '#ffffff', 'left', '800');
  text(ctx, `Day ${world.day}`, 150, 32, 19, '#d9f2c8', 'left', '800');
  text(ctx, `Earned ${world.earned}`, 248, 32, 15, '#b9d9a4', 'left');
  // day progress (sun arc)
  const t = sunT(world);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(415, 44, 20, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = '#ffd94d';
  blob(ctx, 415 + Math.cos(Math.PI * (1 - t)) * 20, 44 - Math.sin(Math.PI * t) * 20, 5);
  drawCalendar(ctx, world);
  text(ctx, 'H help · P pause · M mute', VIEW_W - 16, 32, 13, '#b9d9a4', 'right');
}

function drawPanel(ctx, world) {
  const x = PANEL_X;
  const w = VIEW_W - PANEL_X - 16;
  ctx.fillStyle = 'rgba(255,251,238,0.95)';
  rr(ctx, x, 76, w, 624, 14);
  ctx.fill();
  ctx.strokeStyle = '#c9b489';
  ctx.lineWidth = 2;
  rr(ctx, x, 76, w, 624, 14);
  ctx.stroke();

  text(ctx, 'TOOLS', x + 16, 98, 14, '#7a4a10', 'left', '800');
  TOOLS.forEach((tool, i) => {
    const tx = x + 14 + i * 66;
    const active = world.tool === tool.id;
    ctx.fillStyle = active ? '#ffe9a8' : '#f3ead2';
    rr(ctx, tx, 112, 60, 56, 9);
    ctx.fill();
    if (active) {
      ctx.strokeStyle = '#e8a33c';
      ctx.lineWidth = 2.6;
      rr(ctx, tx, 112, 60, 56, 9);
      ctx.stroke();
    }
    drawToolIcon(ctx, tool.id, tx + 30, 132, world);
    text(ctx, tool.key, tx + 30, 160, 12, '#7a4a10', 'center', '800');
  });
  // can water level
  text(ctx, `Can water ${world.canWater}/${CAN_CAPACITY}`, x + 16, 186, 13, '#2f74ad', 'left', '700');
  for (let i = 0; i < CAN_CAPACITY; i++) {
    ctx.fillStyle = i < world.canWater ? '#3f8fd2' : 'rgba(63,143,210,0.25)';
    rr(ctx, x + 118 + i * 16, 179, 12, 13, 3);
    ctx.fill();
  }

  text(ctx, 'SEEDS  (click: select · right-click: buy)', x + 16, 216, 12.5, '#7a4a10', 'left', '800');
  CROPS.forEach((crop, i) => {
    const y = 236 + i * 40;
    const sel = world.selectedCrop === crop.id && world.tool === 'seeds';
    ctx.fillStyle = sel ? '#eaf6d8' : 'transparent';
    rr(ctx, x + 10, y - 17, w - 20, 36, 8);
    ctx.fill();
    if (sel) {
      ctx.strokeStyle = '#7db85c';
      ctx.lineWidth = 2;
      rr(ctx, x + 10, y - 17, w - 20, 36, 8);
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(x + 30, y + 14);
    ctx.scale(0.6, 0.6);
    drawPlant(ctx, crop, 3, 0, 0, 1);
    ctx.restore();
    text(ctx, crop.name, x + 56, y - 4, 15, '#33512a', 'left', '700');
    const season = seasonOf(world.day);
    const rate = growthRate(crop, season);
    const days = (crop.growDays / rate).toFixed(1);
    text(ctx, `${days}d · sell ${crop.sellPrice}c`, x + 56, y + 12, 11.5, '#7a8a6a', 'left');
    text(ctx, `× ${world.seeds[crop.id]}`, x + w - 96, y - 2, 15, '#33512a', 'left', '800');
    ctx.fillStyle = world.coins >= crop.seedCost ? '#7db85c' : '#c8c2ae';
    rr(ctx, x + w - 52, y - 13, 40, 26, 7);
    ctx.fill();
    text(ctx, `${crop.seedCost}c`, x + w - 32, y, 12.5, '#ffffff', 'center', '800');
  });

  const hy = 236 + CROPS.length * 40 + 16;
  text(ctx, 'HARVEST BASKET', x + 16, hy, 14, '#7a4a10', 'left', '800');
  let line = 0;
  for (const crop of CROPS) {
    const n = world.produce[crop.id] || 0;
    if (n <= 0) continue;
    const y = hy + 24 + line * 24;
    ctx.fillStyle = crop.color;
    blob(ctx, x + 26, y, 6);
    text(ctx, `${crop.name} × ${n}`, x + 42, y, 14, '#33512a', 'left', '700');
    text(ctx, `${n * crop.sellPrice}c`, x + w - 16, y, 14, '#7a4a10', 'right', '700');
    line++;
  }
  if (line === 0) text(ctx, 'Empty — harvest mature crops!', x + 16, hy + 24, 13, '#7a8a6a', 'left');
  const total = produceValue(world);
  ctx.fillStyle = total > 0 ? '#e8a33c' : '#c8c2ae';
  rr(ctx, x + 16, hy + 24 + Math.max(1, line) * 24 + 8, w - 32, 34, 9);
  ctx.fill();
  text(ctx, total > 0 ? `SELL ALL · +${total} coins  (B)` : 'SELL ALL', x + w / 2, hy + 24 + Math.max(1, line) * 24 + 25, 15, '#ffffff', 'center', '800');

  text(ctx, `Harvested: ${world.harvested} · Planted: ${world.stats.planted}`, x + 16, 664, 12.5, '#7a8a6a', 'left');
  text(ctx, 'Click a bed to use the tool.', x + 16, 684, 12.5, '#7a8a6a', 'left');
}

function drawToolIcon(ctx, id, x, y, world) {
  if (id === 'can') drawCan(ctx, x - 10, y + 2, 0.1);
  else if (id === 'hoe') drawHoe(ctx, x - 8, y - 8, 0);
  else if (id === 'basket') drawBasket(ctx, x - 2, y - 4, world);
  else drawSeedPouch(ctx, x - 8, y - 4, world);
}

function drawLog(ctx, world) {
  ctx.fillStyle = 'rgba(43,66,35,0.82)';
  rr(ctx, 16, VIEW_H - 92, 430, 78, 10);
  ctx.fill();
  world.log.slice(0, 3).forEach((line, i) => {
    text(ctx, line, 30, VIEW_H - 72 + i * 22, 14, '#eaf6d8', 'left', i === 0 ? '700' : '500');
  });
}

function drawBanner(ctx, world) {
  if (!world.banner) return;
  const a = Math.min(1, world.banner.t);
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(255,247,221,0.96)';
  rr(ctx, VIEW_W / 2 - 260, 84, 520, 52, 14);
  ctx.fill();
  ctx.strokeStyle = '#e8a33c';
  ctx.lineWidth = 2.6;
  rr(ctx, VIEW_W / 2 - 260, 84, 520, 52, 14);
  ctx.stroke();
  text(ctx, world.banner.text, VIEW_W / 2, 110, 21, '#7a4a10', 'center', '800');
  ctx.globalAlpha = 1;
}

function drawTitle(ctx, world, view) {
  ctx.fillStyle = 'rgba(28,46,22,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = 'rgba(255,251,238,0.97)';
  rr(ctx, VIEW_W / 2 - 330, 150, 660, 400, 20);
  ctx.fill();
  ctx.strokeStyle = '#7db85c';
  ctx.lineWidth = 3;
  rr(ctx, VIEW_W / 2 - 330, 150, 660, 400, 20);
  ctx.stroke();
  text(ctx, 'VERDANT VALE', VIEW_W / 2, 222, 52, '#33512a', 'center', '900');
  text(ctx, 'a little garden through four seasons', VIEW_W / 2, 262, 19, '#7a8a6a', 'center');
  const lines = [
    'Till the beds, plant seeds, keep them watered,',
    'harvest at the right moment and sell at the market.',
    'Seasons change what grows best — plan your beds!',
    '',
    'Click a bed to use the selected tool · WASD + Space also work',
    '1 Hoe · 2 Seeds · 3 Watering Can · 4 Basket · B sell all',
    'Refill the can at the well. Earn 200 coins to open a new bed row.',
  ];
  lines.forEach((line, i) => text(ctx, line, VIEW_W / 2, 308 + i * 27, 16.5, '#4a5d3a', 'center'));
  const pulse = 0.75 + 0.25 * Math.sin(view.time * 3);
  ctx.globalAlpha = pulse;
  text(ctx, 'Press ENTER or click to start gardening', VIEW_W / 2, 508, 20, '#e8a33c', 'center', '800');
  ctx.globalAlpha = 1;
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(28,46,22,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = 'rgba(255,251,238,0.97)';
  rr(ctx, VIEW_W / 2 - 340, 110, 680, 500, 18);
  ctx.fill();
  text(ctx, 'HOW TO GARDEN', VIEW_W / 2, 152, 28, '#33512a', 'center', '900');
  const lines = [
    '1. Hoe a wild bed to till the soil.',
    '2. Pick a seed in the panel, click the bed to plant.',
    '3. Water every day — dry crops grow slowly, then wilt, then wither.',
    '4. Refill the watering can at the well (click it).',
    '5. Harvest mature crops with the basket, sell at the market (B).',
    '6. Buy more seeds with the coin buttons in the seed list.',
    '',
    'Each season lasts 7 days. Crops grow faster in their favourite',
    'season (the panel shows live grow times). Winter is slow —',
    'stock up on fast crops before the snow.',
    '',
    'WASD / arrows: walk · Space: use tool on nearest bed',
    '1-4: tools · Q/E: cycle seed · B: sell all · P: pause · M: mute',
  ];
  lines.forEach((line, i) => text(ctx, line, VIEW_W / 2 - 300, 196 + i * 27, 16, '#4a5d3a', 'left'));
  text(ctx, 'Press H or click to close', VIEW_W / 2, 578, 16, '#e8a33c', 'center', '800');
}

export function draw(ctx, world, view) {
  drawSky(ctx, world);
  drawDeco(ctx, world);
  drawStall(ctx, world);
  drawWell(ctx);
  for (let i = 0; i < COLS * ROWS_MAX; i++) drawBed(ctx, world, i, view);
  drawGardener(ctx, world, view);
  drawParticles(ctx, view);
  drawTopBar(ctx, world);
  drawPanel(ctx, world);
  drawLog(ctx, world);
  drawBanner(ctx, world);
  if (world.phase === 'paused') {
    ctx.fillStyle = 'rgba(28,46,22,0.45)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    text(ctx, 'PAUSED', VIEW_W / 2, VIEW_H / 2, 44, '#ffffff', 'center', '900');
    text(ctx, 'press P to continue', VIEW_W / 2, VIEW_H / 2 + 42, 17, '#eaf6d8', 'center');
  }
  if (world.phase === 'title') drawTitle(ctx, world, view);
  if (view.showHelp) drawHelp(ctx);
}

// Panel hit zones, shared with input handling.
export function panelHit(world, x, y) {
  const px = PANEL_X;
  const w = VIEW_W - PANEL_X - 16;
  if (x < px || x > px + w) return null;
  for (let i = 0; i < TOOLS.length; i++) {
    const tx = px + 14 + i * 66;
    if (x >= tx && x <= tx + 60 && y >= 112 && y <= 168) return { kind: 'tool', id: TOOLS[i].id };
  }
  for (let i = 0; i < CROPS.length; i++) {
    const cy = 236 + i * 40;
    if (y >= cy - 17 && y <= cy + 19) {
      if (x >= px + w - 52 && x <= px + w - 12) return { kind: 'buy', id: CROPS[i].id };
      return { kind: 'seed', id: CROPS[i].id };
    }
  }
  const hy = 236 + CROPS.length * 40 + 16;
  const line = CROPS.filter((c) => (world.produce[c.id] || 0) > 0).length;
  const by = hy + 24 + Math.max(1, line) * 24 + 8;
  if (x >= px + 16 && x <= px + w - 16 && y >= by && y <= by + 34) return { kind: 'sell' };
  return null;
}

