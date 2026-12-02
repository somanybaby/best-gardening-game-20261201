// Verdant Vale — keyboard and mouse input. Produces intent objects the main
// loop consumes: walk targets, tool applications, panel actions, UI toggles.

import { TOOLS, CROPS } from './config.js';
import { plotAtPoint, plotRect, panelHit, WELL, STALL } from './render.js';

export function createInput(canvas, world, view, actions) {
  const keys = new Set();

  function toGame(ev) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((ev.clientX - rect.left) / rect.width) * canvas.width,
      y: ((ev.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  canvas.addEventListener('mousemove', (ev) => {
    const p = toGame(ev);
    view.mouse = p;
    view.hoverPlot = plotAtPoint(p.x, p.y);
  });

  canvas.addEventListener('click', (ev) => {
    const p = toGame(ev);
    if (view.showHelp) { view.showHelp = false; return; }
    if (world.phase === 'title') { actions.start(); return; }
    if (world.phase !== 'play') return;

    const hit = panelHit(world, p.x, p.y);
    if (hit) {
      if (hit.kind === 'tool') actions.setTool(hit.id);
      else if (hit.kind === 'seed') actions.selectSeed(hit.id);
      else if (hit.kind === 'buy') actions.buy(hit.id);
      else if (hit.kind === 'sell') actions.sell();
      return;
    }
    if (Math.hypot(p.x - WELL.x, p.y - WELL.y) <= WELL.r + 12) {
      actions.walkTo(WELL.x - 70, WELL.y + 20, () => actions.refill());
      return;
    }
    if (p.x >= STALL.x && p.x <= STALL.x + STALL.w && p.y >= STALL.y && p.y <= STALL.y + STALL.h + 24) {
      actions.walkTo(STALL.x + STALL.w / 2, STALL.y + STALL.h + 34, () => actions.sell());
      return;
    }
    const idx = plotAtPoint(p.x, p.y);
    if (idx >= 0) {
      const r = plotRect(idx);
      actions.walkTo(r.cx, r.y + r.h + 36, () => actions.useTool(idx));
      return;
    }
    actions.walkTo(p.x, p.y, null);
  });

  canvas.addEventListener('contextmenu', (ev) => {
    ev.preventDefault();
    const p = toGame(ev);
    if (world.phase !== 'play') return;
    const hit = panelHit(world, p.x, p.y);
    if (hit && (hit.kind === 'seed' || hit.kind === 'buy')) actions.buy(hit.id);
  });

  window.addEventListener('keydown', (ev) => {
    const k = ev.key.toLowerCase();
    keys.add(k);
    if (k === 'enter' && world.phase === 'title') { actions.start(); return; }
    if (k === 'h') { view.showHelp = !view.showHelp; return; }
    if (k === 'm') { actions.toggleMute(); return; }
    if (k === 'p' || k === 'escape') { actions.togglePause(); return; }
    if (world.phase !== 'play') return;
    const tool = TOOLS.find((t) => t.key === k);
    if (tool) { actions.setTool(tool.id); return; }
    if (k === 'q' || k === 'e') {
      const i = CROPS.findIndex((c) => c.id === world.selectedCrop);
      const next = (i + (k === 'e' ? 1 : CROPS.length - 1)) % CROPS.length;
      actions.selectSeed(CROPS[next].id);
      return;
    }
    if (k === 'b') { actions.sell(); return; }
    if (k === ' ') {
      ev.preventDefault();
      const idx = nearestPlot(world);
      if (idx >= 0) actions.useTool(idx);
    }
  });

  window.addEventListener('keyup', (ev) => keys.delete(ev.key.toLowerCase()));

  return { keys };
}

export function nearestPlot(world) {
  const g = world.gardener;
  let best = -1;
  let bestD = 130;
  for (let i = 0; i < world.plots.length; i++) {
    const r = plotRect(i);
    const d = Math.hypot(g.x - r.cx, g.y - (r.y + r.h + 36));
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

export function readMove(keys) {
  let dx = 0;
  let dy = 0;
  if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
  if (keys.has('d') || keys.has('arrowright')) dx += 1;
  if (keys.has('w') || keys.has('arrowup')) dy -= 1;
  if (keys.has('s') || keys.has('arrowdown')) dy += 1;
  if (dx !== 0 && dy !== 0) { dx *= Math.SQRT1_2; dy *= Math.SQRT1_2; }
  return { dx, dy };
}
