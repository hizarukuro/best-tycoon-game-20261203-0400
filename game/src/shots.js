// shots.js — the staged scenes behind the screenshots. One job: when the page is opened
// with ?shot=<name>, build one honest scene of the real game — real stalls, real tallies,
// the real ledger — and hold it still for the camera. Nothing here fakes a system: every
// number on a staged frame is one the game's own rules produced or could produce.

import { KIND_BY_ID } from './economy.js';
import { plotRect } from './render.js';
import { settleDay } from './state.js';
import { makeVisitor } from './visitors.js';

function place(state, index, defId, tier, takings = 0, visitors = 0) {
  state.plots[index] = { defId, tier, todayTakings: takings, todayVisitors: visitors };
}

function crowd(state, specs) {
  for (const s of specs) {
    const v = makeVisitor(state, {
      kind: KIND_BY_ID[s.kind],
      x: s.x,
      lane: s.lane,
      y: s.lane,
      target: s.target ?? -1,
      mode: s.mode || 'walk',
      visits: 2,
    });
    if (s.atStall) {
      const r = plotRect(s.target);
      v.x = r.cx + (s.dx || 0);
      v.y = r.frontY;
      v.mode = 'visit';
      v.timer = 5;
    }
    state.visitors.push(v);
  }
}

const WALKERS = [
  { kind: 'stroller', x: 180, lane: 452 }, { kind: 'family', x: 330, lane: 476 },
  { kind: 'teen', x: 470, lane: 500 }, { kind: 'angler', x: 590, lane: 452 },
  { kind: 'family', x: 720, lane: 500 }, { kind: 'stroller', x: 860, lane: 476 },
  { kind: 'teen', x: 990, lane: 452 }, { kind: 'stroller', x: 1120, lane: 500 },
];

export function stageShot(state, name) {
  state.speed = 0;
  state.frozen = true;
  if (name === 'title') {
    place(state, 1, 'icecream', 1);
    place(state, 2, 'shy', 1);
    place(state, 4, 'carousel', 1);
    place(state, 7, 'chips', 1);
    place(state, 9, 'floss', 1);
    state.cash = 1140;
    crowd(state, WALKERS.slice(0, 5));
    state.phase = 'title';
    return;
  }
  if (name === 'cover') {
    // Day 14, midsummer: eight stalls up, two of them gilded, the regatta in town.
    state.day = 14;
    state.dayTime = 8.5;
    place(state, 0, 'shy', 2, 96, 21);
    place(state, 1, 'icecream', 3, 212, 44);
    place(state, 2, 'floss', 1, 74, 19);
    place(state, 3, 'arcade', 2, 168, 31);
    place(state, 4, 'carousel', 2, 240, 38);
    place(state, 6, 'chips', 2, 186, 25);
    place(state, 8, 'fortune', 1, 88, 13);
    place(state, 10, 'bandstand', 1, 142, 17);
    state.cash = 6240;
    state.staff = 3;
    state.todayVisitors = 148;
    state.todayTakings = 1206;
    state.weather = { id: 'sunny', name: 'Sunny', icon: '☀', visitorMult: 1.25 };
    state.news = { id: 'regatta', headline: 'Regatta Day — the bay is full of sails', visitorMult: 1.5, spendMult: 1 };
    state.selectedPlot = 1;
    state.medalsWon = new Set(['first', 'tier3', 'fivefig', 'upgrades']);
    crowd(state, [
      ...WALKERS,
      { kind: 'family', target: 1, atStall: true, dx: -18 },
      { kind: 'family', target: 1, atStall: true, dx: 16 },
      { kind: 'teen', target: 3, atStall: true, dx: -8 },
      { kind: 'stroller', target: 10, atStall: true, dx: 10 },
      { kind: 'angler', target: 6, atStall: true, dx: -12 },
    ]);
    state.pops.push({ x: plotRect(1).cx - 8, y: plotRect(1).baseY - 128, amount: 7, age: 0.3 });
    state.pops.push({ x: plotRect(4).cx + 20, y: plotRect(4).baseY - 128, amount: 9, age: 0.55 });
    state.phase = 'trading';
    return;
  }
  if (name === 'customers') {
    // Day 21, a heatwave: eleven stalls, the ice cream queue is the pier's story.
    state.day = 21;
    state.dayTime = 6;
    place(state, 0, 'shy', 2, 88, 19);
    place(state, 1, 'icecream', 3, 342, 71);
    place(state, 2, 'floss', 2, 96, 24);
    place(state, 3, 'arcade', 3, 228, 42);
    place(state, 4, 'carousel', 3, 296, 45);
    place(state, 5, 'fortune', 2, 104, 16);
    place(state, 6, 'chips', 3, 264, 36);
    place(state, 7, 'icecream', 2, 238, 49);
    place(state, 8, 'bandstand', 2, 176, 21);
    place(state, 9, 'floss', 1, 68, 17);
    place(state, 10, 'arcade', 1, 118, 22);
    state.cash = 9840;
    state.staff = 5;
    state.todayVisitors = 203;
    state.todayTakings = 1976;
    state.weather = { id: 'heatwave', name: 'Heatwave', icon: '🔥', visitorMult: 1.15 };
    state.news = { id: 'school', headline: 'School trip! Families everywhere', visitorMult: 1.15, spendMult: 1, kindBoost: 'family' };
    state.selectedPlot = 1;
    state.medalsWon = new Set(['first', 'tier3', 'fivefig', 'upgrades', 'allkinds', 'crowd']);
    crowd(state, [
      ...WALKERS,
      { kind: 'family', x: 240, lane: 476 }, { kind: 'family', x: 420, lane: 452 },
      { kind: 'family', x: 660, lane: 476 }, { kind: 'teen', x: 790, lane: 500 },
      { kind: 'family', target: 1, atStall: true, dx: -30 },
      { kind: 'family', target: 1, atStall: true, dx: -4 },
      { kind: 'family', target: 1, atStall: true, dx: 22 },
      { kind: 'family', target: 7, atStall: true, dx: -14 },
      { kind: 'teen', target: 3, atStall: true, dx: 12 },
      { kind: 'angler', target: 6, atStall: true, dx: -16 },
      { kind: 'stroller', target: 8, atStall: true, dx: 6 },
    ]);
    state.pops.push({ x: plotRect(1).cx + 6, y: plotRect(1).baseY - 128, amount: 8, age: 0.25 });
    state.pops.push({ x: plotRect(6).cx - 14, y: plotRect(6).baseY - 150, amount: 11, age: 0.5 });
    state.pops.push({ x: plotRect(4).cx + 12, y: plotRect(4).baseY - 128, amount: 10, age: 0.65 });
    state.phase = 'trading';
    return;
  }
  if (name === 'profit') {
    // The day-21 ledger, settled by the game's own rules from a full pier's day.
    state.day = 21;
    place(state, 0, 'shy', 2, 88, 19);
    place(state, 1, 'icecream', 3, 342, 71);
    place(state, 2, 'floss', 2, 96, 24);
    place(state, 3, 'arcade', 3, 228, 42);
    place(state, 4, 'carousel', 3, 296, 45);
    place(state, 5, 'fortune', 2, 104, 16);
    place(state, 6, 'chips', 3, 264, 36);
    place(state, 7, 'icecream', 2, 238, 49);
    place(state, 8, 'bandstand', 2, 176, 21);
    place(state, 9, 'floss', 1, 68, 17);
    place(state, 10, 'arcade', 1, 118, 22);
    state.cash = 9840;
    state.staff = 5;
    state.todayVisitors = 203;
    state.todayTakings = state.plots.reduce((s, p) => s + (p ? p.todayTakings : 0), 0);
    state.weather = { id: 'heatwave', name: 'Heatwave', icon: '🔥', visitorMult: 1.15 };
    state.news = { id: 'school', headline: 'School trip! Families everywhere', visitorMult: 1.15, spendMult: 1, kindBoost: 'family' };
    state.medalsWon = new Set(['first', 'tier3', 'fivefig', 'upgrades', 'allkinds']);
    state.stats.bestDayVisitors = 203;
    settleDay(state);
    state.phase = 'ledger';
    return;
  }
  state.phase = 'title';
}
