// ui.js — everything the player reads that is not the painted scene: the top strip (money,
// day, visitors, net worth, medals), the build menu with its eight priced stalls and the
// staff card, the selected stall's panel, the day's headline banner, the profit screen
// (the day ledger) and the season results. One job: the words and the buttons.

import { BUILDINGS, BUILDING_BY_ID, TIER_TAKINGS, upgradeCost } from './buildings.js';
import { MEDALS, footfallBonus } from './economy.js';
import { DAY_SECONDS, GOAL_NET_WORTH, SEASON_DAYS, STAFF_MAX, STAFF_WAGE, builtCount, expectedVisitors, netWorth, seasonGrade } from './state.js';

export const pounds = (n) => '£' + Math.round(n).toLocaleString('en-GB');

const el = (id) => document.getElementById(id);
let bannerTimer = 0;

// The build menu: one card per stall type with its cost and character, and the staff card.
export function renderBuildMenu(state, actions) {
  const bar = el('buildbar');
  bar.innerHTML = '';
  for (const def of BUILDINGS) {
    const card = document.createElement('button');
    card.className = 'bcard' + (state.buildPick === def.id ? ' picked' : '') + (state.cash < def.cost || builtCount(state) >= 12 ? ' cant' : '');
    card.innerHTML = `<div class="bn">${def.name}</div><div class="bc">${pounds(def.cost)}</div>` +
      `<div class="bd">£${def.price} a head · loves ${def.loves}<br>upkeep ${pounds(def.upkeep)}/day</div>`;
    card.title = `Build a ${def.name}: click, then click an empty plot`;
    card.addEventListener('click', () => actions.pickBuild(def.id));
    bar.appendChild(card);
  }
  const staff = document.createElement('div');
  staff.className = 'bcard';
  staff.id = 'staffcard';
  staff.innerHTML = `<div class="bn">Pier Hands 🧑‍🔧</div><div class="bc">${state.staff}/${STAFF_MAX} hired</div>` +
    `<div class="bd">+6% takings each<br>${pounds(STAFF_WAGE)}/day each</div>` +
    `<button class="mini" id="hire" ${state.staff >= STAFF_MAX ? 'disabled' : ''}>HIRE</button> ` +
    `<button class="mini" id="fire" ${state.staff <= 0 ? 'disabled' : ''}>FIRE</button>`;
  bar.appendChild(staff);
  staff.querySelector('#hire').addEventListener('click', () => actions.hire());
  staff.querySelector('#fire').addEventListener('click', () => actions.fire());
}

// The top strip, refreshed every frame from the live state.
export function refreshTopbar(state) {
  el('cash').textContent = pounds(state.cash);
  el('staffline').textContent = `Staff ${state.staff} · ${pounds(state.staff * STAFF_WAGE)}/day`;
  el('daylabel').textContent = `DAY ${Math.min(state.day, SEASON_DAYS)} OF ${SEASON_DAYS}`;
  el('weather').textContent = `${state.weather.icon} ${state.weather.name}`;
  el('dayfill').style.width = `${Math.min(100, (state.dayTime / DAY_SECONDS) * 100)}%`;
  el('visitors').textContent = String(state.todayVisitors);
  el('expect').textContent = `≈${expectedVisitors(state)} expected`;
  const worth = netWorth(state);
  el('worth').textContent = pounds(worth);
  el('goalfill').style.width = `${Math.min(100, (worth / GOAL_NET_WORTH) * 100)}%`;
  el('medals').textContent = `${state.medalsWon.size}/10`;
  for (const [id, speed] of [['sp0', 0], ['sp1', 1], ['sp2', 2]]) {
    el(id).classList.toggle('on', state.speed === speed);
  }
}

// A one-line hint under the top strip (what to do next).
export function showHint(text) {
  const hint = el('hint');
  if (!text) {
    hint.style.display = 'none';
    return;
  }
  hint.textContent = text;
  hint.style.display = 'block';
}

// The day's headline, worn like a banner across the pier for its first seconds.
export function showBanner(text, seconds = 4) {
  const banner = el('banner');
  if (!text) {
    banner.style.display = 'none';
    return;
  }
  banner.textContent = text;
  banner.style.display = 'block';
  bannerTimer = seconds;
}

export function tickBanner(dt) {
  if (bannerTimer > 0) {
    bannerTimer -= dt;
    if (bannerTimer <= 0) el('banner').style.display = 'none';
  }
}

// The selected plot's panel: a stall's day, its footfall, and its two decisions.
export function renderSelection(state, actions) {
  const panel = el('selpanel');
  const i = state.selectedPlot;
  if (i < 0 || state.phase !== 'trading') {
    panel.style.display = 'none';
    return;
  }
  const plot = state.plots[i];
  if (!plot) {
    panel.style.display = 'none';
    return;
  }
  const def = BUILDING_BY_ID[plot.defId];
  const upCost = upgradeCost(def, plot.tier);
  const bonus = Math.round(footfallBonus(state.plots, i) * 100);
  panel.innerHTML =
    `<h3>${def.name} ${'★'.repeat(plot.tier)}</h3>` +
    `<div class="row"><span>Takings today</span><b>${pounds(plot.todayTakings)}</b></div>` +
    `<div class="row"><span>Visitors served</span><b>${plot.todayVisitors}</b></div>` +
    `<div class="row"><span>Footfall bonus</span><b>+${bonus}%</b></div>` +
    `<div class="row"><span>Tier trade</span><b>×${TIER_TAKINGS[plot.tier - 1]}</b></div>` +
    `<div class="acts">` +
    (upCost !== null
      ? `<button id="up" ${state.cash < upCost ? 'disabled' : ''}>⬆ TIER ${plot.tier + 1} · ${pounds(upCost)}</button>`
      : `<button disabled>MAX TIER</button>`) +
    `<button id="dem" class="danger">DEMOLISH</button></div>`;
  panel.style.display = 'block';
  const up = panel.querySelector('#up');
  if (up) up.addEventListener('click', () => actions.upgrade());
  panel.querySelector('#dem').addEventListener('click', () => actions.demolish());
}

function medalsHtml(state, freshIds = []) {
  return MEDALS.map((m) => {
    const won = state.medalsWon.has(m.id);
    const fresh = freshIds.includes(m.id) ? ' new' : '';
    return `<span class="medal${won ? ' won' : ''}${fresh}" title="${m.hint}">${won ? '🏅' : '·'} ${m.name}</span>`;
  }).join('');
}

// The profit screen: one day's ledger, stall by stall, with the season's medals beneath.
export function showLedger(state, actions) {
  const L = state.ledger;
  const sheet = el('ledgersheet');
  const rows = L.rows.map((r) =>
    `<tr><td>${r.name} ${'★'.repeat(r.tier)}</td><td>${r.visitors}</td><td>${pounds(r.takings)}</td><td>−${pounds(r.upkeep)}</td></tr>`).join('');
  const netCls = L.net >= 0 ? 'pos' : 'neg';
  sheet.innerHTML =
    `<h2>DAY ${L.day} — THE LEDGER</h2>` +
    `<p class="counts">${L.weather.icon} ${L.weather.name}${L.news ? ' · ' + L.news.headline : ''} · ${L.visitors} visitors came to the pier</p>` +
    `<table class="ledger"><tr><th>STALL</th><th>SERVED</th><th>TAKINGS</th><th>UPKEEP</th></tr>${rows}` +
    `<tr><td>Staff wages (${state.staff} hands)</td><td></td><td></td><td>−${pounds(L.wages)}</td></tr>` +
    `<tr class="total"><td>DAY'S PROFIT</td><td></td><td>${pounds(L.takings)}</td><td class="${netCls}">${L.net >= 0 ? '+' : '−'}${pounds(Math.abs(L.net))}</td></tr></table>` +
    (L.best ? `<p class="counts">Best stall: <b style="color:#ffd94d">${L.best.name}</b> took ${pounds(L.best.takings)} · Cash ${pounds(state.cash)} · Net worth ${pounds(netWorth(state))}</p>` : '') +
    (state.newMedals.length ? `<p class="hook" style="font-size:16px">🏅 New medal${state.newMedals.length > 1 ? 's' : ''}: ${state.newMedals.map((id) => MEDALS.find((m) => m.id === id).name).join(' · ')}</p>` : '') +
    `<div class="medals">${medalsHtml(state, state.newMedals)}</div>` +
    `<button class="bigbtn" id="nextday">${state.day >= SEASON_DAYS ? 'SEE THE SEASON' : 'OPEN DAY ' + (state.day + 1)}</button>`;
  el('ledger').style.display = 'flex';
  sheet.querySelector('#nextday').addEventListener('click', () => actions.nextDay());
}

export function hideLedger() {
  el('ledger').style.display = 'none';
}

// The season results: the grade, the worth, the run's numbers and all ten medals.
export function showResults(state, actions) {
  const grade = seasonGrade(state);
  const sheet = el('resultssheet');
  sheet.innerHTML =
    `<h2>THE SEASON CLOSES</h2>` +
    `<p class="hook" style="font-size:26px;color:#ffd94d">${grade.title}</p>` +
    `<p class="counts">${grade.line}</p>` +
    `<table class="ledger">` +
    `<tr><td>Final net worth</td><td>${pounds(netWorth(state))}</td></tr>` +
    `<tr><td>Goal</td><td>${pounds(GOAL_NET_WORTH)}</td></tr>` +
    `<tr><td>Season takings</td><td>${pounds(state.stats.totalTakings)}</td></tr>` +
    `<tr><td>Season costs</td><td>−${pounds(state.stats.totalCosts)}</td></tr>` +
    `<tr><td>Best day</td><td>${pounds(state.stats.bestDayTakings)} · ${state.stats.bestDayVisitors} visitors</td></tr>` +
    `<tr><td>Stalls built · upgrades</td><td>${state.stats.built} · ${state.stats.upgrades}</td></tr></table>` +
    `<div class="medals">${medalsHtml(state)}</div>` +
    `<button class="bigbtn" id="again">A NEW SEASON</button>`;
  el('results').style.display = 'flex';
  sheet.querySelector('#again').addEventListener('click', () => actions.restart());
}

export function showTitle() {
  el('title').style.display = 'flex';
}

export function hideTitle() {
  el('title').style.display = 'none';
}

export function announce(state, text) {
  el('status').textContent = text;
}
