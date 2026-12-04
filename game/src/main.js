// main.js — Saltwind Pier's engine room. One job: run the season. It boots the state,
// drives the frame loop (the crowd, the day clock, the coin pops), wires every click and
// key to an action, and closes each day into its ledger until the season ends.

import { BUILDING_BY_ID } from './buildings.js';
import { drawScene, plotAt } from './render.js';
import { stageShot } from './shots.js';
import {
  DAY_SECONDS, SEASON_DAYS, buildStall, createGame, demolishStall, fireHand, hireHand,
  settleDay, startNextDay, upgradeStall,
} from './state.js';
import * as ui from './ui.js';
import { updateVisitors } from './visitors.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 20261203);
const shot = params.get('shot');

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const state = createGame(seed);

const actions = {
  pickBuild(id) {
    if (state.phase !== 'trading') return;
    state.buildPick = state.buildPick === id ? null : id;
    if (state.buildPick) {
      const def = BUILDING_BY_ID[id];
      ui.showHint(`Placing the ${def.name} — click a chalk plot on the pier. It loves ${def.loves} days.`);
    } else {
      ui.showHint('');
    }
    ui.renderBuildMenu(state, actions);
  },
  upgrade() {
    if (upgradeStall(state, state.selectedPlot)) {
      ui.renderSelection(state, actions);
      ui.renderBuildMenu(state, actions);
    }
  },
  demolish() {
    if (demolishStall(state, state.selectedPlot)) {
      ui.renderSelection(state, actions);
      ui.renderBuildMenu(state, actions);
    }
  },
  hire() {
    if (hireHand(state)) ui.renderBuildMenu(state, actions);
  },
  fire() {
    if (fireHand(state)) ui.renderBuildMenu(state, actions);
  },
  setSpeed(n) {
    state.speed = n;
  },
  start() {
    ui.hideTitle();
    state.phase = 'trading';
    openDay();
  },
  nextDay() {
    ui.hideLedger();
    if (state.day >= SEASON_DAYS) {
      state.phase = 'results';
      ui.showResults(state, actions);
      return;
    }
    startNextDay(state);
    state.phase = 'trading';
    openDay();
  },
  restart() {
    const next = new URLSearchParams(location.search);
    next.set('seed', String(seed + 1));
    location.search = next.toString();
  },
};

// The day's opening: the weather, the news, and the first hint of the morning.
function openDay() {
  const news = state.news ? ` · ${state.news.headline}` : '';
  ui.showBanner(`${state.weather.icon} Day ${state.day}: ${state.weather.name}${news}`, 4.5);
  if (state.day === 1) {
    ui.showHint('Pick a stall card below, then click a chalk plot to build your first stall.');
  }
  ui.renderBuildMenu(state, actions);
  ui.renderSelection(state, actions);
}

// Canvas clicks: build on a chalk plot, or select whatever stands there.
canvas.addEventListener('click', (ev) => {
  if (state.phase !== 'trading') return;
  const rect = canvas.getBoundingClientRect();
  const x = (ev.clientX - rect.left) * (canvas.width / rect.width);
  const y = (ev.clientY - rect.top) * (canvas.height / rect.height);
  const i = plotAt(x, y);
  if (i < 0) {
    state.selectedPlot = -1;
    ui.renderSelection(state, actions);
    return;
  }
  if (state.buildPick && !state.plots[i]) {
    if (buildStall(state, i, state.buildPick)) {
      ui.showHint('');
      ui.renderBuildMenu(state, actions);
    }
    ui.renderSelection(state, actions);
    return;
  }
  state.selectedPlot = i;
  if (!state.plots[i]) {
    ui.showHint('An empty plot. Pick a stall card below, then click the plot to build on it.');
  }
  ui.renderSelection(state, actions);
});

for (const [id, n] of [['sp0', 0], ['sp1', 1], ['sp2', 2]]) {
  document.getElementById(id).addEventListener('click', () => actions.setSpeed(n));
}
document.getElementById('startbtn').addEventListener('click', () => actions.start());

window.addEventListener('keydown', (ev) => {
  if (ev.code === 'Space') {
    ev.preventDefault();
    if (state.phase === 'trading') state.speed = state.speed === 0 ? 1 : 0;
  }
  if (ev.key === '1') state.speed = 1;
  if (ev.key === '2') state.speed = 2;
  if (ev.key === 'Escape') {
    state.buildPick = null;
    state.selectedPlot = -1;
    ui.renderBuildMenu(state, actions);
    ui.renderSelection(state, actions);
    ui.showHint('');
  }
});

// The frame loop: pier time runs only while trading; the sea and sky always breathe.
let last = performance.now();
let uiClock = 0;
function frame(now) {
  const rawDt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  if (state.phase === 'trading' && !state.frozen) {
    const dt = rawDt * state.speed;
    if (dt > 0) {
      state.dayTime += dt;
      updateVisitors(state, dt);
      for (const pop of state.pops) pop.age += dt;
      state.pops = state.pops.filter((p) => p.age < 0.95);
      if (state.dayTime >= DAY_SECONDS) {
        settleDay(state);
        state.phase = 'ledger';
        ui.showLedger(state, actions);
        ui.renderSelection(state, actions);
      }
    }
  }
  ui.tickBanner(rawDt);
  uiClock += rawDt;
  if (uiClock > 0.4) {
    uiClock = 0;
    ui.refreshTopbar(state);
    if (state.phase === 'trading') {
      ui.renderSelection(state, actions);
      ui.renderBuildMenu(state, actions);
    }
  }
  drawScene(ctx, state, t);
  requestAnimationFrame(frame);
}

// Boot: a staged scene for the camera, or the title screen for a player.
if (shot) {
  stageShot(state, shot);
  if (state.phase === 'title') ui.showTitle();
  if (state.phase === 'ledger') ui.showLedger(state, actions);
  if (state.phase === 'trading' && state.news) {
    ui.showBanner(`${state.weather.icon} Day ${state.day}: ${state.weather.name} · ${state.news.headline}`, 9999);
  }
  ui.renderBuildMenu(state, actions);
  ui.renderSelection(state, actions);
} else {
  ui.showTitle();
  ui.renderBuildMenu(state, actions);
}
ui.refreshTopbar(state);
window.__saltwind = { state, actions };
requestAnimationFrame(frame);
