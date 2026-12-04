// state.js — one season at Saltwind Pier: the run's state and every rule that changes it.
// One job: hold the pier (12 plots, cash, day, staff, weather, news, medals) and answer the
// questions the rest of the game asks — what can be built, what a day earned, what it cost.

import { BUILDING_BY_ID, TIER_TAKINGS, investedAt, upkeepAt, upgradeCost } from './buildings.js';
import { MEDALS, footfallBonus, newsForDay, weatherFactor, weatherForDay } from './economy.js';
import { mulberry32 } from './random.js';

export const SEASON_DAYS = 30;
export const GOAL_NET_WORTH = 30000;
export const START_CASH = 2500;
export const PLOT_COUNT = 12;
export const STAFF_WAGE = 25;      // per hand, per day
export const STAFF_MAX = 6;
export const STAFF_BONUS = 0.06;   // each hand lifts every stall's takings by 6%
export const DAY_SECONDS = 16;     // one trading day at 1x speed

export function createGame(seed) {
  const rng = mulberry32(seed);
  const state = {
    rng,
    seed,
    cash: START_CASH,
    day: 1,
    dayTime: 0,              // seconds into the current day
    speed: 1,                // 0 paused, 1, 2
    phase: 'title',          // title | trading | ledger | results
    plots: new Array(PLOT_COUNT).fill(null), // null or { defId, tier, todayTakings, todayVisitors }
    staff: 0,
    weather: null,
    news: null,
    visitors: [],            // live crowd, owned by main.js's simulation
    pops: [],                // coin pops, owned by the renderer
    todayVisitors: 0,
    todayTakings: 0,
    selectedPlot: -1,
    buildPick: null,         // building id chosen in the build menu, awaiting a plot
    ledger: null,            // the last settled day, for the profit screen
    medalsWon: new Set(),
    newMedals: [],           // medals won at the last settlement, for the ledger screen
    netWorthPeak: START_CASH,
    stats: {
      built: 0, upgrades: 0, demolished: 0,
      bestDayVisitors: 0, bestDayTakings: 0,
      streak: 0, bestStreak: 0, stormProfit: false,
      totalTakings: 0, totalCosts: 0,
    },
  };
  state.weather = weatherForDay(rng);
  state.news = newsForDay(rng);
  return state;
}

// What the pier is worth: cash in hand plus the stalls at 85% of everything spent on them.
export function netWorth(state) {
  let worth = state.cash;
  for (const plot of state.plots) {
    if (!plot) continue;
    worth += Math.round(investedAt(BUILDING_BY_ID[plot.defId], plot.tier) * 0.85);
  }
  return worth;
}

export function builtCount(state) {
  return state.plots.filter(Boolean).length;
}

// The pier's pull today: how many visitors the day should bring through the gate.
export function expectedVisitors(state) {
  const appeal = state.plots.reduce((sum, p) => sum + (p ? BUILDING_BY_ID[p.defId].appeal : 0), 0);
  let crowd = (22 + appeal * 1.6) * state.weather.visitorMult;
  if (state.news) crowd *= state.news.visitorMult || 1;
  return Math.round(crowd);
}

// What one visitor's spend at a stall is worth, with every modifier of the day applied.
export function spendAt(state, plotIndex, kind) {
  const plot = state.plots[plotIndex];
  const def = BUILDING_BY_ID[plot.defId];
  let amount = def.price * (1 + 0.5 * (plot.tier - 1));
  amount *= kind.spend;
  amount *= 1 + footfallBonus(state.plots, plotIndex) * 0.5;
  amount *= 1 + state.staff * STAFF_BONUS;
  if (state.news) {
    amount *= state.news.spendMult || 1;
    if (state.news.buildingBoost && state.news.buildingBoost[def.id]) amount *= state.news.buildingBoost[def.id];
    if (state.news.buildingDrag && state.news.buildingDrag.includes(def.id)) amount *= 0.5;
  }
  // Weather moves the till through the crowd and the stall's own taste for the day.
  amount *= weatherFactor(def, state.weather);
  return amount;
}

// Record one visitor's spend: the till, the stall's day, and a coin pop for the renderer.
export function recordSpend(state, plotIndex, amount, x, y) {
  const plot = state.plots[plotIndex];
  if (!plot) return;
  const pounds = Math.max(1, Math.round(amount));
  state.cash += pounds;
  state.todayTakings += pounds;
  plot.todayTakings += pounds;
  plot.todayVisitors += 1;
  state.pops.push({ x, y, amount: pounds, age: 0 });
}

// --- Actions the player takes -----------------------------------------------------------

export function canBuild(state, def) {
  return state.cash >= def.cost && state.plots.some((p) => !p);
}

export function buildStall(state, plotIndex, defId) {
  const def = BUILDING_BY_ID[defId];
  if (!def || state.plots[plotIndex] || state.cash < def.cost) return false;
  state.cash -= def.cost;
  state.plots[plotIndex] = { defId, tier: 1, todayTakings: 0, todayVisitors: 0 };
  state.stats.built += 1;
  state.selectedPlot = plotIndex;
  state.buildPick = null;
  checkMedals(state);
  return true;
}

export function upgradeStall(state, plotIndex) {
  const plot = state.plots[plotIndex];
  if (!plot) return false;
  const cost = upgradeCost(BUILDING_BY_ID[plot.defId], plot.tier);
  if (cost === null || state.cash < cost) return false;
  state.cash -= cost;
  plot.tier += 1;
  state.stats.upgrades += 1;
  checkMedals(state);
  return true;
}

export function demolishStall(state, plotIndex) {
  const plot = state.plots[plotIndex];
  if (!plot) return false;
  const refund = Math.round(investedAt(BUILDING_BY_ID[plot.defId], plot.tier) * 0.5);
  state.cash += refund;
  state.plots[plotIndex] = null;
  state.stats.demolished += 1;
  if (state.selectedPlot === plotIndex) state.selectedPlot = -1;
  return true;
}

export function hireHand(state) {
  if (state.staff >= STAFF_MAX) return false;
  state.staff += 1;
  return true;
}

export function fireHand(state) {
  if (state.staff <= 0) return false;
  state.staff -= 1;
  return true;
}

// --- The day's settlement: the profit screen's numbers ----------------------------------

// Close the day: charge upkeep and wages, write the ledger, roll tomorrow's weather and
// news, and check the medals. Returns the ledger the profit screen shows.
export function settleDay(state) {
  const rows = [];
  let upkeep = 0;
  state.plots.forEach((plot, i) => {
    if (!plot) return;
    const def = BUILDING_BY_ID[plot.defId];
    const up = upkeepAt(def, plot.tier);
    upkeep += up;
    rows.push({ name: def.name, tier: plot.tier, takings: plot.todayTakings, visitors: plot.todayVisitors, upkeep: up, plot: i });
  });
  rows.sort((a, b) => b.takings - a.takings);
  const wages = state.staff * STAFF_WAGE;
  const takings = state.todayTakings;
  const net = takings - upkeep - wages;
  state.cash -= upkeep + wages;

  const stats = state.stats;
  stats.totalTakings += takings;
  stats.totalCosts += upkeep + wages;
  stats.bestDayVisitors = Math.max(stats.bestDayVisitors, state.todayVisitors);
  stats.bestDayTakings = Math.max(stats.bestDayTakings, takings);
  if (net > 0) {
    stats.streak += 1;
    stats.bestStreak = Math.max(stats.bestStreak, stats.streak);
    if (state.weather.id === 'storm') stats.stormProfit = true;
  } else {
    stats.streak = 0;
  }

  state.netWorthPeak = Math.max(state.netWorthPeak, netWorth(state));
  const before = new Set(state.medalsWon);
  checkMedals(state);
  state.newMedals = [...state.medalsWon].filter((id) => !before.has(id));

  state.ledger = {
    day: state.day, rows, takings, upkeep, wages, net,
    visitors: state.todayVisitors, weather: state.weather, news: state.news,
    best: rows[0] || null,
  };
  return state.ledger;
}

// Open the next day: clear the stalls' tallies and draw the new sky.
export function startNextDay(state) {
  state.day += 1;
  state.dayTime = 0;
  state.todayVisitors = 0;
  state.todayTakings = 0;
  // Yesterday's crowd stays on the boards: a pier never truly empties overnight, and the
  // morning's first spenders are the folk who were already strolling.
  for (const plot of state.plots) {
    if (!plot) continue;
    plot.todayTakings = 0;
    plot.todayVisitors = 0;
  }
  state.weather = weatherForDay(state.rng);
  state.news = newsForDay(state.rng);
}

// The season's verdict, for the results screen.
export function seasonGrade(state) {
  const worth = netWorth(state);
  if (worth >= GOAL_NET_WORTH) return { title: 'PIER MOGUL', line: 'The goal is met — Saltwind Pier is the talk of the coast.' };
  if (worth >= 22000) return { title: 'Pier Master', line: 'A grand season, a whisker short of the goal.' };
  if (worth >= 15000) return { title: 'Seasoned Keeper', line: 'The pier hums along nicely under your hand.' };
  if (worth >= 8000) return { title: 'Promising Start', line: 'The boards are busy; a bolder pier would earn more.' };
  return { title: 'Quiet Boards', line: 'The gulls out-earned the stalls this season.' };
}

// Award any medal whose test now passes.
export function checkMedals(state) {
  state.netWorthPeak = Math.max(state.netWorthPeak, netWorth(state));
  for (const medal of MEDALS) {
    if (!state.medalsWon.has(medal.id) && medal.test(state)) state.medalsWon.add(medal.id);
  }
}

// A stall's expected daily takings at today's rates, for the build menu's honest pitch.
export function projectedTakings(state, def) {
  const crowd = expectedVisitors({ ...state, plots: state.plots });
  const built = Math.max(1, builtCount(state) + 1);
  const share = def.appeal / Math.max(10, state.plots.reduce((s, p) => s + (p ? BUILDING_BY_ID[p.defId].appeal : 0), def.appeal));
  return Math.round(crowd * share * def.price * TIER_TAKINGS[0] * Math.max(1, built / 6));
}
