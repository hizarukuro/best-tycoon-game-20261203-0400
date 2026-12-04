// render.js — Saltwind Pier drawn on canvas. One job: the picture. The sea, the sky, the
// boardwalk with its twelve plots, eight stalls with silhouettes of their own, the crowd
// walking the promenade, and the gold coin pops when a visitor spends. No game rules live
// here; it reads the state and paints it.

import { BUILDING_BY_ID } from './buildings.js';

export const VIEW_W = 1280;
export const VIEW_H = 800;

const DECK = { x: 36, y: 268, w: 1208, h: 412 };
const COL_X = (c) => 150 + c * 190;
const TOP_BASE = 415;    // top-row stalls stand on this line, drawn upward
const PROM_BOTTOM = 515; // the promenade's lower edge
const BOTTOM_BASE = 660; // bottom-row stalls stand on this line, drawn upward to face it

// The plot rectangles, shared with the click handling in main.js.
export function plotRect(i) {
  const col = i % 6;
  const top = i < 6;
  const baseY = top ? TOP_BASE : BOTTOM_BASE;
  return {
    x: COL_X(col) - 84,
    y: baseY - 158,
    w: 168,
    h: 158,
    cx: COL_X(col),
    baseY,
    frontY: top ? TOP_BASE + 14 : PROM_BOTTOM + 4,
    top,
  };
}

export function plotAt(x, y) {
  for (let i = 0; i < 12; i++) {
    const r = plotRect(i);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return i;
  }
  return -1;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// --- The world behind the pier ----------------------------------------------------------

function drawSky(ctx, state, t) {
  const frac = state.dayTime / 16;
  const dusk = Math.sin(Math.min(1, frac) * Math.PI); // 0 at dawn, 1 at noon... reversed below
  const warm = 1 - dusk;
  const sky = ctx.createLinearGradient(0, 0, 0, 190);
  if (state.weather.id === 'storm') {
    sky.addColorStop(0, '#4a5a6e');
    sky.addColorStop(1, '#7d8fa3');
  } else if (state.weather.id === 'drizzle' || state.weather.id === 'cloudy') {
    sky.addColorStop(0, '#8fb0c9');
    sky.addColorStop(1, '#c8dde8');
  } else {
    sky.addColorStop(0, warm > 0.6 ? '#7ec3ee' : '#5ea9e6');
    sky.addColorStop(1, warm > 0.6 ? '#cfeef7' : '#ffe3b3');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, 190);

  // The sun, with slow rays on a fine day.
  const sx = 1120;
  const sy = 74;
  if (state.weather.id === 'sunny' || state.weather.id === 'heatwave' || state.weather.id === 'breezy') {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(t * 0.05);
    ctx.strokeStyle = 'rgba(255,196,0,0.5)';
    ctx.lineWidth = 5;
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(44, 0);
      ctx.lineTo(58, 0);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(sx, sy, 36, 0, Math.PI * 2);
    ctx.fill();
  }

  // Two layers of drifting cloud.
  ctx.fillStyle = state.weather.id === 'storm' ? 'rgba(52,64,80,0.85)' : 'rgba(255,255,255,0.85)';
  for (let layer = 0; layer < 2; layer++) {
    const speed = layer === 0 ? 6 : 13;
    const yBase = layer === 0 ? 44 : 108;
    const scale = layer === 0 ? 0.7 : 1;
    for (let i = 0; i < 4; i++) {
      const cx = ((i * 340 + t * speed + layer * 170) % (VIEW_W + 240)) - 120;
      ctx.beginPath();
      ctx.ellipse(cx, yBase, 52 * scale, 17 * scale, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 34 * scale, yBase + 4, 38 * scale, 13 * scale, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - 36 * scale, yBase + 5, 32 * scale, 11 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Gulls: two strokes apiece, wheeling slowly.
  ctx.strokeStyle = 'rgba(40,60,80,0.7)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 5; i++) {
    const gx = (i * 260 + t * 22) % (VIEW_W + 80) - 40;
    const gy = 60 + (i % 3) * 34 + Math.sin(t * 1.3 + i) * 6;
    const flap = Math.sin(t * 6 + i * 2) * 5;
    ctx.beginPath();
    ctx.moveTo(gx - 11, gy + flap);
    ctx.quadraticCurveTo(gx - 4, gy - 4, gx, gy);
    ctx.quadraticCurveTo(gx + 4, gy - 4, gx + 11, gy + flap);
    ctx.stroke();
  }

  // The far headland and its lighthouse, left.
  ctx.fillStyle = '#6f9a7d';
  ctx.beginPath();
  ctx.moveTo(0, 190);
  ctx.quadraticCurveTo(90, 128, 210, 168);
  ctx.quadraticCurveTo(280, 188, 340, 190);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f4f1e6';
  ctx.fillRect(196, 96, 17, 76);
  ctx.fillStyle = '#c62f4d';
  ctx.fillRect(196, 96, 17, 10);
  ctx.fillRect(196, 118, 17, 10);
  ctx.fillRect(196, 140, 17, 10);
  ctx.fillStyle = '#4a4238';
  ctx.fillRect(188, 168, 33, 9);
  ctx.fillStyle = '#333';
  ctx.fillRect(193, 86, 23, 10);
}

function drawSea(ctx, state, t) {
  const sea = ctx.createLinearGradient(0, 190, 0, VIEW_H);
  sea.addColorStop(0, state.weather.id === 'storm' ? '#2c5a74' : '#2e7ea6');
  sea.addColorStop(1, '#174a66');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 190, VIEW_W, VIEW_H - 190);
  // Moving wave strokes, two depths.
  ctx.lineWidth = 2.5;
  for (let row = 0; row < 9; row++) {
    const y = 208 + row * 66 + (row % 2) * 18;
    if (y > DECK.y - 24 && y < DECK.y + DECK.h + 30) continue;
    ctx.strokeStyle = `rgba(255,255,255,${0.10 + (row % 3) * 0.05})`;
    const drift = (t * (14 + row * 3)) % 90;
    ctx.beginPath();
    for (let x = -90 + drift; x < VIEW_W + 40; x += 90) {
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 22, y - 6, x + 45, y);
    }
    ctx.stroke();
  }
}

function drawDeck(ctx) {
  // Piles down into the water.
  ctx.fillStyle = '#5d4630';
  for (let x = 70; x < VIEW_W - 40; x += 118) {
    ctx.fillRect(x, DECK.y + DECK.h - 6, 16, 120);
  }
  // The boardwalk itself: planks with seams, a lighter promenade down the middle.
  ctx.fillStyle = '#a97c50';
  ctx.fillRect(DECK.x, DECK.y, DECK.w, DECK.h);
  ctx.strokeStyle = 'rgba(70,45,20,0.35)';
  ctx.lineWidth = 1.5;
  for (let x = DECK.x + 24; x < DECK.x + DECK.w; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, DECK.y);
    ctx.lineTo(x, DECK.y + DECK.h);
    ctx.stroke();
  }
  ctx.fillStyle = '#c49a68';
  ctx.fillRect(DECK.x, TOP_BASE, DECK.w, PROM_BOTTOM - TOP_BASE);
  ctx.fillStyle = 'rgba(255,244,214,0.5)';
  ctx.fillRect(DECK.x, TOP_BASE, DECK.w, 4);
  ctx.fillRect(DECK.x, PROM_BOTTOM - 4, DECK.w, 4);
  // A red carpet line down the promenade, so the crowd's road reads at a glance.
  ctx.strokeStyle = 'rgba(198,47,77,0.55)';
  ctx.lineWidth = 3;
  ctx.setLineDash([16, 12]);
  ctx.beginPath();
  ctx.moveTo(DECK.x + 8, (TOP_BASE + PROM_BOTTOM) / 2);
  ctx.lineTo(DECK.x + DECK.w - 8, (TOP_BASE + PROM_BOTTOM) / 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // Edge rails.
  ctx.fillStyle = '#7a5a38';
  ctx.fillRect(DECK.x, DECK.y - 8, DECK.w, 8);
  ctx.fillRect(DECK.x, DECK.y + DECK.h, DECK.w, 8);
}

// --- The stalls -------------------------------------------------------------------------

function stallPlate(ctx, plot, def, cx, y) {
  // The name plate under a built stall: name, tier stars, today's takings.
  const label = `${def.name}`;
  ctx.font = '700 14px system-ui, sans-serif';
  const w = Math.max(96, ctx.measureText(label).width + 18);
  ctx.fillStyle = 'rgba(20,26,38,0.82)';
  roundRect(ctx, cx - w / 2, y, w, 40, 7);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, y + 17);
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillStyle = '#ffd94d';
  const stars = '★'.repeat(plot.tier);
  ctx.fillText(`${stars}  £${plot.todayTakings} today`, cx, y + 34);
}

function drawStallBody(ctx, def, tier, t) {
  // Drawn in a 150-wide box standing on y=0, growing upward into negative y.
  const sway = Math.sin(t * 1.4 + def.cost) * 1.5;
  ctx.save();
  switch (def.id) {
    case 'shy': {
      ctx.fillStyle = def.wall;
      ctx.fillRect(-52, -52, 104, 52);
      ctx.fillStyle = def.roof;
      ctx.beginPath();
      ctx.moveTo(-64, -52);
      ctx.lineTo(0, -112);
      ctx.lineTo(64, -52);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(-32, -82);
      ctx.lineTo(0, -112);
      ctx.lineTo(32, -82);
      ctx.lineTo(18, -66);
      ctx.lineTo(-18, -66);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#7a4a21';
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.arc(i * 26, -18, 10, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'floss': {
      ctx.fillStyle = def.wall;
      roundRect(ctx, -46, -46, 92, 46, 8);
      ctx.fill();
      ctx.strokeStyle = '#8a5a2b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, -46);
      ctx.lineTo(0, -84);
      ctx.stroke();
      ctx.save();
      ctx.translate(sway, -102);
      ctx.fillStyle = def.roof;
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.ellipse(Math.cos(i) * 14, Math.sin(i * 2.1) * 8, 17, 12, i, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      ctx.fillStyle = '#333';
      ctx.beginPath();
      ctx.arc(-28, 2, 9, 0, Math.PI * 2);
      ctx.arc(28, 2, 9, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'icecream': {
      ctx.fillStyle = def.wall;
      ctx.fillRect(-50, -64, 100, 64);
      ctx.fillStyle = def.roof;
      for (let i = 0; i < 5; i++) ctx.fillRect(-58 + i * 24, -78, 12, 16);
      ctx.fillStyle = '#e4572e';
      ctx.beginPath();
      ctx.moveTo(-13, -82);
      ctx.lineTo(13, -82);
      ctx.lineTo(0, -112);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ff8fab';
      ctx.beginPath();
      ctx.arc(0, -92, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2e6f8e';
      ctx.fillRect(-34, -44, 68, 26);
      break;
    }
    case 'fortune': {
      ctx.fillStyle = def.wall;
      ctx.fillRect(-48, -56, 96, 56);
      ctx.fillStyle = def.roof;
      ctx.beginPath();
      ctx.arc(0, -56, 52, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath();
      ctx.arc(0, -118, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = def.roof;
      ctx.beginPath();
      ctx.arc(4, -121, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd94d';
      for (const [x, y] of [[-28, -84], [24, -92], [8, -70]]) {
        ctx.beginPath();
        ctx.arc(x, y, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#2c1c4d';
      roundRect(ctx, -16, -42, 32, 42, 12);
      ctx.fill();
      break;
    }
    case 'chips': {
      ctx.fillStyle = def.wall;
      ctx.fillRect(-54, -70, 108, 70);
      ctx.fillStyle = def.roof;
      ctx.fillRect(-60, -84, 120, 14);
      ctx.fillStyle = '#8a8f96';
      ctx.fillRect(30, -112, 16, 30);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(38 + Math.sin(t * 2 + i) * 4, -122 - i * 13 - ((t * 14) % 13), 6 + i * 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffd94d';
      roundRect(ctx, -40, -58, 80, 24, 5);
      ctx.fill();
      ctx.fillStyle = '#20304a';
      ctx.font = '900 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('FISH', 0, -41);
      break;
    }
    case 'arcade': {
      ctx.fillStyle = '#2a3852';
      ctx.fillRect(-56, -88, 112, 88);
      ctx.fillStyle = def.wall;
      ctx.fillRect(-56, -88, 112, 22);
      ctx.fillStyle = '#20304a';
      ctx.font = '900 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ARCADE', 0, -72);
      const blink = Math.floor(t * 2.4) % 2;
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = (i + blink) % 2 ? '#ff5d8f' : '#4dd8ff';
        roundRect(ctx, -44 + i * 24, -52, 18, 30, 3);
        ctx.fill();
      }
      break;
    }
    case 'carousel': {
      ctx.fillStyle = '#8a5a2b';
      ctx.fillRect(-58, -14, 116, 14);
      ctx.strokeStyle = '#c62f4d';
      ctx.lineWidth = 4;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 24, -14);
        ctx.lineTo(i * 24, -78);
        ctx.stroke();
      }
      const off = Math.sin(t * 1.8) * 5;
      ctx.fillStyle = '#fff';
      for (let i = -1; i <= 1; i++) {
        const hx = i * 34 + (i === 0 ? off : -off);
        roundRect(ctx, hx - 13, -52, 26, 15, 6);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(hx + 12, -56, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = def.roof;
      ctx.beginPath();
      ctx.moveTo(-68, -76);
      ctx.lineTo(0, -122);
      ctx.lineTo(68, -76);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath();
      ctx.arc(0, -124, 6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'bandstand': {
      ctx.fillStyle = '#dcefe4';
      ctx.fillRect(-56, -12, 112, 12);
      ctx.strokeStyle = '#5d4630';
      ctx.lineWidth = 5;
      for (const x of [-46, -16, 16, 46]) {
        ctx.beginPath();
        ctx.moveTo(x, -12);
        ctx.lineTo(x, -74);
        ctx.stroke();
      }
      ctx.fillStyle = def.roof;
      ctx.beginPath();
      ctx.arc(0, -74, 62, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#ffd94d';
      ctx.font = '900 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('♪', -14, -34);
      ctx.fillText('♫', 16, -44);
      break;
    }
    default:
      ctx.fillStyle = def.wall;
      ctx.fillRect(-50, -70, 100, 70);
  }
  // Tier trim: a gold band for tier 2, a gold band and finial glow for tier 3.
  if (tier >= 2) {
    ctx.fillStyle = '#ffd94d';
    ctx.fillRect(-58, -6, 116, 5);
  }
  if (tier >= 3) {
    ctx.fillStyle = 'rgba(255,217,77,0.9)';
    ctx.beginPath();
    ctx.arc(0, -126, 5 + Math.sin(t * 3) * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPlot(ctx, state, i, t) {
  const r = plotRect(i);
  const plot = state.plots[i];
  ctx.save();
  if (!plot) {
    // An empty plot: chalk outline, a hammer mark, and a BUILD tag when it is the target.
    const active = state.buildPick || state.selectedPlot === i;
    ctx.strokeStyle = active ? '#ffd94d' : 'rgba(255,255,255,0.65)';
    ctx.lineWidth = active ? 3.5 : 2;
    ctx.setLineDash([9, 7]);
    ctx.strokeRect(r.x + 8, r.baseY - 118, r.w - 16, 110);
    ctx.setLineDash([]);
    ctx.fillStyle = active ? '#ffd94d' : 'rgba(255,255,255,0.75)';
    ctx.font = '900 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('+', r.cx, r.baseY - 52);
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillText(state.buildPick ? 'BUILD HERE' : 'EMPTY PLOT', r.cx, r.baseY - 28);
    ctx.restore();
    return;
  }
  const def = BUILDING_BY_ID[plot.defId];
  ctx.translate(r.cx, r.baseY);
  drawStallBody(ctx, def, plot.tier, t + i);
  ctx.restore();
  // The name plate: under a top-row stall, across a bottom-row stall's front like a sign.
  stallPlate(ctx, plot, def, r.cx, r.top ? TOP_BASE + 2 : BOTTOM_BASE - 42);
}

// --- The crowd --------------------------------------------------------------------------

export function drawVisitor(ctx, v, t) {
  const bob = Math.abs(Math.sin(t * 9 + v.phase)) * (v.state === 'walk' ? 3 : 0.6);
  const x = v.x;
  const y = v.y - bob;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(x, v.y + 13, 10, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = v.kind.colour;
  roundRect(ctx, x - 7, y - 6, 14, 17, 5);
  ctx.fill();
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(x, y - 12, 6.4, 0, Math.PI * 2);
  ctx.fill();
  if (v.kind.id === 'angler') {
    ctx.strokeStyle = '#5d4630';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 6, y - 2);
    ctx.lineTo(x + 17, y - 18);
    ctx.stroke();
  }
  if (v.kind.id === 'family') {
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(x + 10, y + 6, 4.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPops(ctx, state) {
  for (const pop of state.pops) {
    const life = pop.age / 0.95;
    if (life >= 1) continue;
    ctx.globalAlpha = 1 - life;
    ctx.font = '900 19px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd94d';
    ctx.strokeStyle = 'rgba(60,40,0,0.85)';
    ctx.lineWidth = 4;
    const y = pop.y - life * 38;
    ctx.strokeText(`+£${pop.amount}`, pop.x, y);
    ctx.fillText(`+£${pop.amount}`, pop.x, y);
  }
  ctx.globalAlpha = 1;
}

function drawWeatherOverlay(ctx, state, t) {
  if (state.weather.id === 'drizzle' || state.weather.id === 'storm') {
    const drops = state.weather.id === 'storm' ? 130 : 60;
    ctx.strokeStyle = 'rgba(220,238,255,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < drops; i++) {
      const x = ((i * 97 + t * 620) % (VIEW_W + 60)) - 30;
      const y = (i * 61 + t * 780) % VIEW_H;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 7, y + 17);
    }
    ctx.stroke();
  }
  if (state.weather.id === 'storm') {
    ctx.fillStyle = 'rgba(20,30,50,0.16)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

// The whole scene, in paint order.
export function drawScene(ctx, state, t) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawSky(ctx, state, t);
  drawSea(ctx, state, t);
  drawDeck(ctx);
  for (let i = 0; i < 6; i++) drawPlot(ctx, state, i, t);
  const sorted = [...state.visitors].sort((a, b) => a.y - b.y);
  for (const v of sorted) drawVisitor(ctx, v, t);
  for (let i = 6; i < 12; i++) drawPlot(ctx, state, i, t);
  drawPops(ctx, state);
  drawWeatherOverlay(ctx, state, t);
}
