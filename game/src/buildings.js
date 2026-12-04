// buildings.js — the eight stall types a Saltwind Pier can hold, and the tier ladder every
// stall climbs. One job: the catalogue. Costs, prices, upkeep and tastes live here so the
// economy, the renderer and the build menu all read the same numbers.

// Tier multipliers: a stall at tier t takes TIER_TAKINGS[t] times its base trade and charges
// TIER_PRICE[t] times its base price; climbing costs a share of the original build cost.
export const TIER_TAKINGS = [1, 1.8, 3.1];
export const TIER_PRICE = [1, 1.3, 1.7];
export const TIER_UPKEEP = [1, 1.6, 2.4];
export const UPGRADE_COST = [0, 1.2, 2.3]; // x build cost, to reach tier 2 / tier 3
export const MAX_TIER = 3;

// Each stall: id, name, build cost in pounds, base price (what one visitor pays), appeal
// (how strongly it pulls visitors in), daily upkeep at tier 1, the weather it loves and the
// weather it hates, and the two colours its silhouette is painted with.
export const BUILDINGS = [
  { id: 'shy',      name: 'Coconut Shy',      cost: 300,  price: 4,  appeal: 5, upkeep: 6,  loves: 'sunny',    hates: 'storm',   roof: '#e4572e', wall: '#f6e3ce' },
  { id: 'floss',    name: 'Candyfloss Cart',  cost: 380,  price: 3,  appeal: 6, upkeep: 7,  loves: 'breezy',   hates: 'drizzle', roof: '#f28bb4', wall: '#fdeef5' },
  { id: 'icecream', name: 'Ice Cream Kiosk',  cost: 450,  price: 4,  appeal: 7, upkeep: 9,  loves: 'heatwave', hates: 'storm',   roof: '#fdfdfd', wall: '#ffe9a8' },
  { id: 'fortune',  name: 'Fortune Teller',   cost: 550,  price: 6,  appeal: 5, upkeep: 8,  loves: 'cloudy',   hates: 'heatwave', roof: '#5b3a8e', wall: '#e6dcf5' },
  { id: 'chips',    name: 'Fish & Chips',     cost: 700,  price: 7,  appeal: 8, upkeep: 14, loves: 'breezy',   hates: 'heatwave', roof: '#2e6f8e', wall: '#eef6f8' },
  { id: 'arcade',   name: 'Arcade Hall',      cost: 950,  price: 5,  appeal: 9, upkeep: 18, loves: 'drizzle',  hates: 'heatwave', roof: '#20304a', wall: '#ffd94d' },
  { id: 'carousel', name: 'Carousel',         cost: 1600, price: 6,  appeal: 13, upkeep: 26, loves: 'sunny',   hates: 'storm',   roof: '#c62f4d', wall: '#fff3d6' },
  { id: 'bandstand',name: 'Bandstand',        cost: 2200, price: 8,  appeal: 12, upkeep: 30, loves: 'sunny',   hates: 'drizzle', roof: '#1f7a5c', wall: '#eafaf1' },
];

export const BUILDING_BY_ID = Object.fromEntries(BUILDINGS.map((b) => [b.id, b]));

// The price of climbing from `tier` to `tier + 1` for a stall of this type.
export function upgradeCost(def, tier) {
  if (tier >= MAX_TIER) return null;
  return Math.round(def.cost * UPGRADE_COST[tier]);
}

// What a stall of this type and tier charges one visitor, before the day's modifiers.
export function priceAt(def, tier) {
  return def.price * TIER_PRICE[tier - 1];
}

// What a stall of this type and tier costs to run for one day.
export function upkeepAt(def, tier) {
  return Math.round(def.upkeep * TIER_UPKEEP[tier - 1]);
}

// Everything ever spent on a stall (build + upgrades), the base of its resale and worth.
export function investedAt(def, tier) {
  let total = def.cost;
  for (let t = 1; t < tier; t++) total += Math.round(def.cost * UPGRADE_COST[t]);
  return total;
}
