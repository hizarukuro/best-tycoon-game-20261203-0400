// visitors.js — the crowd. One job: people. Visitors stroll onto the pier from the shore
// gate, pick stalls by taste and footfall, spend at the counter (a gold coin pop), wander
// to another stall or drift away. The economy emerges from their feet: weather and news
// change how many come, adjacency changes where they stop.

import { BUILDING_BY_ID } from './buildings.js';
import { pickKind, stallPull } from './economy.js';
import { plotRect } from './render.js';
import { expectedVisitors, recordSpend, spendAt } from './state.js';
import { range } from './random.js';

const LANES = [452, 476, 500];
const MAX_CROWD = 64;

// A new visitor at the shore gate. `fixed` lets the screenshot staging place a person
// exactly where the scene wants them; a live spawn leaves it all to the day.
export function makeVisitor(state, fixed = {}) {
  const kind = fixed.kind || pickKind(state.rng, state.news);
  const lane = fixed.lane ?? LANES[Math.floor(state.rng() * LANES.length)] + range(state.rng, -5, 5);
  const v = {
    kind,
    x: fixed.x ?? -24,
    y: fixed.y ?? lane,
    lane,
    speed: fixed.speed ?? range(state.rng, 95, 150),
    phase: range(state.rng, 0, 6.28),
    visits: fixed.visits ?? 1 + Math.floor(state.rng() * 3),
    target: -2, // -2: not chosen yet, -1: leaving, else a plot index
    mode: 'walk',
    timer: 0,
  };
  if (fixed.target !== undefined) v.target = fixed.target;
  else pickTarget(state, v);
  if (fixed.mode) v.mode = fixed.mode;
  return v;
}

// Choose where a visitor heads next: a stall, weighted by its pull on their kind, or the
// shore gate if they are done (or the pier is empty).
export function pickTarget(state, v) {
  const built = [];
  state.plots.forEach((plot, i) => {
    if (plot) built.push(i);
  });
  if (!built.length || v.visits <= 0 || state.rng() < 0.16) {
    v.target = -1;
    return;
  }
  let total = 0;
  const weights = built.map((i) => {
    const def = BUILDING_BY_ID[state.plots[i].defId];
    const w = stallPull(def, state.plots[i].tier, v.kind, state.plots, i);
    total += w;
    return w;
  });
  let roll = state.rng() * total;
  v.target = built[built.length - 1];
  for (let k = 0; k < built.length; k++) {
    roll -= weights[k];
    if (roll <= 0) {
      v.target = built[k];
      break;
    }
  }
}

// One visitor arriving at a stall counter: the spend itself, with its coin pop.
function spendHere(state, v) {
  const i = v.target;
  const plot = state.plots[i];
  if (!plot) return;
  const r = plotRect(i);
  const amount = spendAt(state, i, v.kind) * range(state.rng, 0.8, 1.25);
  recordSpend(state, i, amount, r.cx + range(state.rng, -26, 26), r.baseY - 140);
}

// Advance the whole crowd by dt seconds of pier time.
export function updateVisitors(state, dt) {
  // Arrivals: the day's expected crowd spread across its seconds.
  if (state.plots.some(Boolean) && state.visitors.length < MAX_CROWD) {
    state.spawnAcc = (state.spawnAcc || 0) + dt * (expectedVisitors(state) / 16);
    while (state.spawnAcc >= 1) {
      state.spawnAcc -= 1;
      state.visitors.push(makeVisitor(state));
      state.todayVisitors += 1;
    }
  }
  const gone = [];
  for (const v of state.visitors) {
    if (v.target >= 0 && !state.plots[v.target]) pickTarget(state, v);
    if (v.mode === 'visit') {
      const r = plotRect(v.target);
      v.y += (r.frontY - v.y) * Math.min(1, dt * 7);
      v.timer -= dt;
      if (v.timer <= 0) {
        v.visits -= 1;
        v.mode = 'walk';
        pickTarget(state, v);
      }
      continue;
    }
    // Walking: toward the target stall's frontage, or off the pier to the right.
    const destX = v.target >= 0 ? plotRect(v.target).cx : 1330;
    const step = v.speed * dt;
    if (Math.abs(destX - v.x) <= Math.max(step, 2)) {
      v.x = destX;
      if (v.target >= 0) {
        v.mode = 'visit';
        v.timer = range(state.rng, 0.3, 0.65);
        spendHere(state, v);
      }
    } else {
      v.x += Math.sign(destX - v.x) * step;
    }
    // Drift back to a promenade lane while walking.
    const laneY = v.target >= 0 ? v.lane : v.lane;
    v.y += (laneY - v.y) * Math.min(1, dt * 3);
    if (v.x > 1312) gone.push(v);
  }
  if (gone.length) state.visitors = state.visitors.filter((v) => !gone.includes(v));
}
