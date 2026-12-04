// economy.js — the weather over Saltwind Pier, the day's news, the visitor kinds and the
// medals. One job: everything that makes one day trade differently from the next, plus the
// footfall arithmetic that ties the pier together: a stall earns more the more built
// neighbours it has, because a busy stretch of boards pulls a crowd past every door.

// The six weathers. visitorMult scales how many people come to the pier at all; a stall
// whose `loves` matches the day trades at 1.5x, one whose `hates` matches at 0.45x.
export const WEATHERS = [
  { id: 'sunny',    name: 'Sunny',    icon: '☀', visitorMult: 1.25 },
  { id: 'breezy',   name: 'Breezy',   icon: '🌤', visitorMult: 1.05 },
  { id: 'cloudy',   name: 'Cloudy',   icon: '☁', visitorMult: 0.9 },
  { id: 'drizzle',  name: 'Drizzle',  icon: '🌦', visitorMult: 0.62 },
  { id: 'heatwave', name: 'Heatwave', icon: '🔥', visitorMult: 1.15 },
  { id: 'storm',    name: 'Storm',    icon: '⛈', visitorMult: 0.34 },
];
export const WEATHER_BY_ID = Object.fromEntries(WEATHERS.map((w) => [w.id, w]));
const WEATHER_ROLL = ['sunny', 'sunny', 'sunny', 'breezy', 'breezy', 'cloudy', 'cloudy', 'drizzle', 'heatwave', 'storm'];

export function weatherForDay(rng) {
  return WEATHER_BY_ID[WEATHER_ROLL[Math.floor(rng() * WEATHER_ROLL.length)]];
}

// The day's pier news: a headline with a real effect. kindBoost doubles one visitor kind's
// share of the crowd; buildingBoost multiplies one stall type's takings; the rest move the
// whole pier. About half the days draw a headline, the rest are plain trading days.
export const NEWS = [
  { id: 'regatta',  headline: 'Regatta Day — the bay is full of sails', visitorMult: 1.5, spendMult: 1 },
  { id: 'coach',    headline: 'A coach party of sixty just rolled in', visitorMult: 1.35, spendMult: 1 },
  { id: 'postcard', headline: 'Postcard craze — everyone wants a souvenir spend', visitorMult: 1, spendMult: 1.2 },
  { id: 'quiet',    headline: 'A quiet day on the coast road', visitorMult: 0.75, spendMult: 1 },
  { id: 'school',   headline: 'School trip! Families everywhere', visitorMult: 1.15, spendMult: 1, kindBoost: 'family' },
  { id: 'angling',  headline: 'Angling contest at the pier head', visitorMult: 1.15, spendMult: 1, kindBoost: 'angler' },
  { id: 'gulls',    headline: 'Seagull raid — the carts guard their goods', visitorMult: 1, spendMult: 1, buildingDrag: ['floss', 'shy'] },
  { id: 'quartet',  headline: 'The string quartet plays the bandstand tonight', visitorMult: 1.1, spendMult: 1, buildingBoost: { bandstand: 2 } },
];

export function newsForDay(rng) {
  if (rng() < 0.48) return null;
  return NEWS[Math.floor(rng() * NEWS.length)];
}

// The four visitor kinds. Each has a colour the renderer paints it with, a share of a plain
// crowd, a spend multiplier, and the stalls it makes a beeline for (weight 2.4 vs 1).
export const VISITOR_KINDS = [
  { id: 'stroller', name: 'Strollers', colour: '#3f7fbf', share: 0.34, spend: 1.15, loves: ['bandstand', 'fortune', 'floss'] },
  { id: 'family',   name: 'Families',  colour: '#e4572e', share: 0.3,  spend: 2.2, loves: ['carousel', 'icecream', 'shy'] },
  { id: 'teen',     name: 'Teens',     colour: '#7a4fd0', share: 0.22, spend: 1.5, loves: ['arcade', 'shy', 'floss'] },
  { id: 'angler',   name: 'Anglers',   colour: '#2e8e5a', share: 0.14, spend: 1.3, loves: ['chips', 'icecream'] },
];
export const KIND_BY_ID = Object.fromEntries(VISITOR_KINDS.map((k) => [k.id, k]));

export function pickKind(rng, news) {
  let total = 0;
  const weights = VISITOR_KINDS.map((k) => {
    let w = k.share;
    if (news && news.kindBoost === k.id) w *= 2;
    total += w;
    return w;
  });
  let roll = rng() * total;
  for (let i = 0; i < VISITOR_KINDS.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return VISITOR_KINDS[i];
  }
  return VISITOR_KINDS[0];
}

// Footfall: how many built neighbours a plot has (the pier is two rows of six; neighbours
// are the plots beside, across and diagonal — the crowd a stall sits inside).
export function neighbourCount(plots, index) {
  const row = Math.floor(index / 6);
  const col = index % 6;
  let n = 0;
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const r = row + dr;
      const c = col + dc;
      if (r < 0 || r > 1 || c < 0 || c > 5) continue;
      if (plots[r * 6 + c]) n++;
    }
  }
  return n;
}

// The footfall bonus a stall trades at: +12% pull per built neighbour, shown in the game
// as FOOTFALL +n%. This is the pier's one rule: cluster, and the whole stretch hums.
export function footfallBonus(plots, index) {
  return neighbourCount(plots, index) * 0.12;
}

// How strongly a stall draws a visitor of a kind: its appeal, lifted by its tier, its
// footfall, and the kind's taste for it.
export function stallPull(def, tier, kind, plots, index) {
  let pull = def.appeal * (1 + 0.35 * (tier - 1));
  pull *= 1 + footfallBonus(plots, index);
  if (kind.loves.includes(def.id)) pull *= 2.4;
  return pull;
}

// What the weather does to one stall type today.
export function weatherFactor(def, weather) {
  if (def.loves === weather.id) return 1.5;
  if (def.hates === weather.id) return 0.45;
  return 1;
}

// The ten pier medals. Each test reads the run's stats (see state.js) and says if it is won.
export const MEDALS = [
  { id: 'first',    name: 'First Stall',    hint: 'Build your first stall', test: (s) => s.stats.built >= 1 },
  { id: 'full',     name: 'Full Pier',      hint: 'Fill all 12 plots', test: (s) => s.plots.filter(Boolean).length >= 12 },
  { id: 'allkinds', name: 'Every Trade',    hint: 'Own all 8 stall types at once', test: (s) => new Set(s.plots.filter(Boolean).map((p) => p.defId)).size >= 8 },
  { id: 'tier3',    name: 'Gilded Roof',    hint: 'Raise a stall to tier 3', test: (s) => s.plots.some((p) => p && p.tier >= 3) },
  { id: 'fivefig',  name: 'Five Figures',   hint: 'Reach £10,000 net worth', test: (s) => s.netWorthPeak >= 10000 },
  { id: 'crowd',    name: 'Crowd Puller',   hint: 'Serve 190 visitors in one day', test: (s) => s.stats.bestDayVisitors >= 190 },
  { id: 'storm',    name: 'Storm Rider',    hint: 'End a storm day in profit', test: (s) => s.stats.stormProfit },
  { id: 'streak',   name: 'Perfect Week',   hint: 'Seven profitable days in a row', test: (s) => s.stats.bestStreak >= 7 },
  { id: 'upgrades', name: 'Raised Roofs',   hint: 'Buy 10 upgrades in a season', test: (s) => s.stats.upgrades >= 10 },
  { id: 'mogul',    name: 'Pier Mogul',     hint: 'Reach the £30,000 goal', test: (s) => s.netWorthPeak >= 30000 },
];
