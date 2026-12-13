// The lake itself: sky that runs dawn to dusk, layered hills, lantern pier,
// shimmering water, reeds and the angler. Pure canvas painting, no images.
import { clamp, lerp, mixColor, css, makeRng } from './rng.js';

export const W = 1280;
export const H = 800;
export const WATER_Y = 452;

// keyframes: [dayT, skyTop, skyMid, skyLow, waterTop, waterDeep, hillFar, hillNear]
const KEYS = [
  [0.00, [58, 64, 112], [196, 120, 130], [250, 196, 140], [92, 110, 138], [34, 52, 84], [86, 84, 118], [44, 58, 76]],
  [0.22, [96, 156, 214], [168, 208, 236], [238, 240, 214], [86, 156, 182], [30, 88, 118], [110, 150, 160], [52, 96, 84]],
  [0.55, [84, 150, 216], [170, 214, 240], [250, 238, 196], [78, 160, 186], [26, 92, 122], [104, 148, 158], [48, 94, 82]],
  [0.80, [70, 74, 138], [214, 130, 110], [252, 186, 110], [96, 104, 140], [36, 50, 88], [92, 82, 116], [42, 54, 72]],
  [1.00, [24, 30, 66], [66, 62, 112], [150, 102, 118], [48, 62, 104], [18, 30, 58], [52, 54, 88], [26, 36, 54]],
];
export function palette(dayT) {
  let a = KEYS[0], b = KEYS[KEYS.length - 1];
  for (let i = 0; i < KEYS.length - 1; i++) {
    if (dayT >= KEYS[i][0] && dayT <= KEYS[i + 1][0]) { a = KEYS[i]; b = KEYS[i + 1]; break; }
  }
  const t = clamp((dayT - a[0]) / Math.max(0.001, b[0] - a[0]), 0, 1);
  const out = {};
  const names = ['skyTop', 'skyMid', 'skyLow', 'waterTop', 'waterDeep', 'hillFar', 'hillNear'];
  names.forEach((n, i) => { out[n] = mixColor(a[i + 1], b[i + 1], t); });
  out.dusk = clamp((dayT - 0.68) / 0.32, 0, 1);
  out.dawn = clamp(1 - dayT / 0.18, 0, 1);
  return out;
}

const stars = (() => { const r = makeRng(4242); return Array.from({ length: 130 }, () => [r() * W, r() * 330, 0.6 + r() * 1.6, r() * 6.28]); })();
const pines = (() => { const r = makeRng(777); return Array.from({ length: 46 }, () => [r() * W, 0.55 + r() * 0.8]); })();
const sparkles = (() => { const r = makeRng(99); return Array.from({ length: 150 }, () => [r(), r(), r() * 6.28]); })();

export function drawSky(ctx, pal, dayT, time) {
  const g = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  g.addColorStop(0, css(pal.skyTop));
  g.addColorStop(0.55, css(pal.skyMid));
  g.addColorStop(1, css(pal.skyLow));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, WATER_Y + 2);
  // stars fade in at both ends of the day
  const starA = Math.max(pal.dusk * 0.9, pal.dawn * 0.45);
  if (starA > 0.02) {
    for (const [x, y, s, ph] of stars) {
      ctx.fillStyle = `rgba(255,246,220,${starA * (0.45 + 0.55 * Math.abs(Math.sin(time * 0.7 + ph)))})`;
      ctx.beginPath(); ctx.arc(x, y, s, 0, 6.29); ctx.fill();
    }
  }
  // sun arcs left to right and sinks; a pale moon takes the last shift
  const sunX = lerp(210, 1080, dayT);
  const sunY = WATER_Y - 40 - Math.sin(clamp(dayT, 0, 1) * Math.PI) * 300;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 190);
  glow.addColorStop(0, 'rgba(255,224,150,.85)');
  glow.addColorStop(0.25, 'rgba(255,196,110,.38)');
  glow.addColorStop(1, 'rgba(255,180,100,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = '#ffe9b8';
  ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#fff6da';
  ctx.beginPath(); ctx.arc(sunX, sunY, 27, 0, 6.29); ctx.fill();
  if (pal.dusk > 0.25) {
    const mx = 1090, my = 96;
    ctx.globalAlpha = pal.dusk;
    ctx.fillStyle = '#f4ecd2';
    ctx.beginPath(); ctx.arc(mx, my, 24, 0, 6.29); ctx.fill();
    ctx.fillStyle = css(pal.skyTop);
    ctx.beginPath(); ctx.arc(mx + 11, my - 5, 20, 0, 6.29); ctx.fill();
    ctx.globalAlpha = 1;
  }
  // slow clouds, warm underneath
  ctx.fillStyle = 'rgba(255,240,224,.32)';
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 263 + time * (4 + i)) % (W + 320)) - 160;
    const cy = 62 + (i % 3) * 52 + Math.sin(i * 2.1) * 10;
    cloud(ctx, cx, cy, 52 + (i % 3) * 20);
  }
  // birds heading home at dusk, out at dawn
  ctx.strokeStyle = 'rgba(40,44,66,.75)';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 5; i++) {
    const bx = ((time * 26 + i * 90) % (W + 200)) - 100;
    const by = 120 + i * 17 + Math.sin(time * 2 + i) * 5;
    const flap = Math.sin(time * 7 + i * 1.7) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 11, by + flap);
    ctx.quadraticCurveTo(bx - 3, by - 4, bx, by);
    ctx.quadraticCurveTo(bx + 3, by - 4, bx + 11, by + flap);
    ctx.stroke();
  }
  return { sunX, sunY };
}
function cloud(ctx, x, y, r) {
  ctx.beginPath();
  ctx.ellipse(x, y, r * 1.5, r * 0.42, 0, 0, 6.29);
  ctx.ellipse(x - r * 0.6, y + r * 0.12, r * 0.85, r * 0.34, 0, 0, 6.29);
  ctx.ellipse(x + r * 0.62, y + r * 0.1, r * 0.9, r * 0.36, 0, 0, 6.29);
  ctx.ellipse(x + r * 0.1, y - r * 0.3, r * 0.8, r * 0.4, 0, 0, 6.29);
  ctx.fill();
}

export function drawHills(ctx, pal) {
  hillBand(ctx, pal.hillFar, WATER_Y, 104, 0.9, 11);
  // pine line on the far shore
  ctx.fillStyle = css(mixColor(pal.hillNear, [20, 34, 40], 0.35));
  for (const [x, s] of pines) pine(ctx, x, WATER_Y - 6 - Math.sin(x * 0.004 + 2) * 16, 30 * s);
  hillBand(ctx, pal.hillNear, WATER_Y + 4, 46, 1.7, 4);
}
function hillBand(ctx, color, baseY, amp, freq, seed) {
  ctx.fillStyle = css(color);
  ctx.beginPath();
  ctx.moveTo(0, baseY);
  for (let x = 0; x <= W; x += 16) {
    const y = baseY - amp * (0.45 + 0.3 * Math.sin(x * 0.0022 * freq + seed) + 0.25 * Math.sin(x * 0.006 * freq + seed * 2));
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, baseY);
  ctx.closePath();
  ctx.fill();
}
function pine(ctx, x, baseY, h) {
  ctx.beginPath();
  ctx.moveTo(x, baseY - h);
  ctx.lineTo(x + h * 0.24, baseY - h * 0.42);
  ctx.lineTo(x + h * 0.12, baseY - h * 0.42);
  ctx.lineTo(x + h * 0.3, baseY);
  ctx.lineTo(x - h * 0.3, baseY);
  ctx.lineTo(x - h * 0.12, baseY - h * 0.42);
  ctx.lineTo(x - h * 0.24, baseY - h * 0.42);
  ctx.closePath();
  ctx.fill();
}

export function drawWater(ctx, pal, time, sunX, weather) {
  const g = ctx.createLinearGradient(0, WATER_Y, 0, H);
  g.addColorStop(0, css(pal.waterTop));
  g.addColorStop(0.35, css(mixColor(pal.waterTop, pal.waterDeep, 0.55)));
  g.addColorStop(1, css(pal.waterDeep));
  ctx.fillStyle = g;
  ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
  // sun glitter path
  for (const [fx, fy, ph] of sparkles) {
    const y = WATER_Y + 8 + fy * (H - WATER_Y - 24);
    const spread = 26 + fy * 150;
    const x = sunX + (fx - 0.5) * 2 * spread + Math.sin(time * 1.4 + ph + y * 0.05) * 7;
    const tw = 0.25 + 0.75 * Math.abs(Math.sin(time * 2.2 + ph * 3));
    ctx.fillStyle = `rgba(255,226,160,${0.34 * tw * (1 - fy * 0.55)})`;
    const wdt = 6 + fy * 30 * tw;
    ctx.fillRect(x - wdt / 2, y, wdt, 2.2);
  }
  // drifting wave lines
  ctx.strokeStyle = 'rgba(230,244,250,.16)';
  ctx.lineWidth = 1.6;
  for (let row = 0; row < 9; row++) {
    const y = WATER_Y + 26 + row * 36;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 22) {
      const yy = y + Math.sin(x * 0.018 + time * (0.9 + row * 0.08) + row * 1.7) * 2.6;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // rain rings when the weather turns
  if (weather === 'rain') {
    ctx.strokeStyle = 'rgba(220,238,250,.4)';
    ctx.lineWidth = 1.3;
    const r = makeRng(31);
    for (let i = 0; i < 42; i++) {
      const x = r() * W, y = WATER_Y + 14 + r() * (H - WATER_Y - 40);
      const rad = 3 + ((time * 26 + i * 7) % 13);
      ctx.globalAlpha = 0.5 * (1 - rad / 16);
      ctx.beginPath(); ctx.ellipse(x, y, rad * 1.7, rad * 0.5, 0, 0, 6.29); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(210,228,246,.35)';
    ctx.beginPath();
    for (let i = 0; i < 70; i++) {
      const x = (i * 97 + time * 420) % (W + 60) - 30;
      const y = (i * 61 + time * 640) % H;
      ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 17);
    }
    ctx.stroke();
  }
  // mist band at dawn
  if (pal.dawn > 0.05) {
    const mg = ctx.createLinearGradient(0, WATER_Y - 26, 0, WATER_Y + 42);
    mg.addColorStop(0, 'rgba(255,238,220,0)');
    mg.addColorStop(0.5, `rgba(255,238,220,${0.34 * pal.dawn})`);
    mg.addColorStop(1, 'rgba(255,238,220,0)');
    ctx.fillStyle = mg;
    ctx.fillRect(0, WATER_Y - 26, W, 68);
  }
}

// Foreground pier on the left, three lantern posts marking the spots,
// reeds and lily pads. Returns the lantern glow centres.
export function drawPier(ctx, pal, time, spotIndex) {
  const deckY = 596;
  // posts into the water
  ctx.fillStyle = '#3d2c20';
  for (const px of [36, 150, 264, 372]) ctx.fillRect(px, deckY + 16, 17, 150);
  // deck planks with warm top light
  for (let i = 0; i < 9; i++) {
    const x = -10 + i * 52;
    const shade = 96 + (i % 3) * 10;
    ctx.fillStyle = `rgb(${shade + 34},${shade - 6},${shade - 46})`;
    ctx.beginPath();
    ctx.moveTo(x, deckY + 22);
    ctx.lineTo(x + 48, deckY + 22);
    ctx.lineTo(x + 62, deckY + 52);
    ctx.lineTo(x + 4, deckY + 52);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,24,14,.55)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  ctx.fillStyle = '#5a3d28';
  ctx.fillRect(-10, deckY + 48, 470, 15);
  // rope rail
  ctx.strokeStyle = 'rgba(214,188,150,.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(8, deckY - 58);
  ctx.quadraticCurveTo(200, deckY - 34, 404, deckY - 52);
  ctx.stroke();
  const lanterns = [];
  const postXs = [52, 212, 372];
  postXs.forEach((px, i) => {
    ctx.fillStyle = '#43301f';
    ctx.fillRect(px - 5, deckY - 118, 10, 142);
    ctx.fillRect(px - 16, deckY - 126, 32, 8);
    const lx = px, ly = deckY - 98;
    const lit = 0.35 + pal.dusk * 0.65 + pal.dawn * 0.4;
    const flicker = 0.92 + 0.08 * Math.sin(time * 9 + i * 2.4);
    const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 86 * flicker);
    glow.addColorStop(0, `rgba(255,206,120,${0.75 * lit})`);
    glow.addColorStop(1, 'rgba(255,180,90,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(lx - 92, ly - 92, 184, 184);
    ctx.fillStyle = '#2c2016';
    ctx.fillRect(lx - 11, ly - 15, 22, 30);
    ctx.fillStyle = `rgba(255,${205 + Math.round(30 * flicker)},130,${0.55 + 0.45 * lit})`;
    ctx.fillRect(lx - 7, ly - 11, 14, 22);
    ctx.fillStyle = '#ffeec4';
    ctx.beginPath(); ctx.ellipse(lx, ly + 2, 3.4, 6.5 * flicker, 0, 0, 6.29); ctx.fill();
    if (i === spotIndex) {
      ctx.strokeStyle = 'rgba(255,224,150,.95)';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(lx, ly, 21 + Math.sin(time * 3) * 2, 0, 6.29); ctx.stroke();
    }
    // lantern reflection
    ctx.fillStyle = `rgba(255,196,110,${0.2 * lit})`;
    for (let s = 0; s < 7; s++) {
      const ry = deckY + 66 + s * 17;
      const rw = 9 + s * 5 + Math.sin(time * 3 + s * 1.8 + i) * 4;
      ctx.fillRect(lx - rw / 2, ry, rw, 3);
    }
    lanterns.push([lx, ly]);
  });
  // bucket + creel basket on the deck
  ctx.fillStyle = '#7a4a2a';
  ctx.beginPath();
  ctx.moveTo(96, deckY + 22); ctx.lineTo(104, deckY - 8); ctx.lineTo(140, deckY - 8); ctx.lineTo(148, deckY + 22);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(50,30,16,.6)';
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(100 + i * 2, deckY + 12 - i * 8); ctx.lineTo(144 - i * 2, deckY + 12 - i * 8); ctx.stroke(); }
  // reeds right + lily pads
  drawReeds(ctx, 1160, 640, time, 15);
  drawReeds(ctx, 640, 712, time, 8);
  for (const [x, y, r] of [[560, 668, 30], [612, 694, 22], [1052, 706, 34], [986, 736, 24], [742, 736, 26]]) {
    ctx.fillStyle = 'rgba(64,120,78,.92)';
    ctx.beginPath();
    ctx.ellipse(x, y + Math.sin(time + x) * 1.6, r, r * 0.34, 0, 0.35, 5.9);
    ctx.lineTo(x, y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(140,190,130,.8)';
    ctx.beginPath(); ctx.ellipse(x - r * 0.3, y - 2, r * 0.4, r * 0.14, -0.2, 0, 6.29); ctx.fill();
  }
  // one lotus bloom
  ctx.fillStyle = '#f2a7bb';
  for (let i = -2; i <= 2; i++) {
    ctx.save();
    ctx.translate(1052, 694);
    ctx.rotate(i * 0.42);
    ctx.beginPath(); ctx.ellipse(0, -11, 6, 13, 0, 0, 6.29); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#f7d774';
  ctx.beginPath(); ctx.arc(1052, 692, 5, 0, 6.29); ctx.fill();
  return lanterns;
}
function drawReeds(ctx, baseX, baseY, time, count) {
  const r = makeRng(baseX);
  for (let i = 0; i < count; i++) {
    const x = baseX + (r() - 0.5) * 130;
    const h = 74 + r() * 76;
    const sway = Math.sin(time * 1.1 + i * 1.3) * 6;
    ctx.strokeStyle = i % 3 ? 'rgba(52,104,66,.95)' : 'rgba(84,140,84,.95)';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(x, baseY + 44);
    ctx.quadraticCurveTo(x + sway * 0.4, baseY - h * 0.5, x + sway, baseY - h);
    ctx.stroke();
    if (i % 4 === 0) {
      ctx.fillStyle = '#6e4a26';
      ctx.beginPath(); ctx.ellipse(x + sway, baseY - h - 8, 5, 15, sway * 0.02, 0, 6.29); ctx.fill();
    }
  }
}

// The angler: hooded silhouette with a scarf, rod bent by `bend` (0..1).
// Returns the rod tip so the line can be drawn from it.
export function drawAngler(ctx, x, deckY, aimAngle, bend, time, reeling) {
  const hipY = deckY - 52, shoulderY = deckY - 108;
  ctx.save();
  ctx.translate(x, 0);
  // legs + boots
  ctx.fillStyle = '#26314a';
  ctx.fillRect(-13, hipY, 11, 52);
  ctx.fillRect(4, hipY, 11, 52);
  ctx.fillStyle = '#1c2436';
  ctx.fillRect(-16, deckY - 4, 17, 7);
  ctx.fillRect(2, deckY - 4, 19, 7);
  // coat
  const coat = ctx.createLinearGradient(0, shoulderY, 0, hipY + 16);
  coat.addColorStop(0, '#b5533c');
  coat.addColorStop(1, '#8a3b2a');
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-17, hipY + 14);
  ctx.quadraticCurveTo(-20, shoulderY + 8, -9, shoulderY - 4);
  ctx.lineTo(13, shoulderY - 4);
  ctx.quadraticCurveTo(21, shoulderY + 22, 17, hipY + 14);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,214,150,.85)';
  ctx.fillRect(-2, shoulderY + 2, 4, 52); // coat opening catching lantern light
  // head, hood, scarf
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath(); ctx.arc(4, shoulderY - 20, 13, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#a34a34';
  ctx.beginPath(); ctx.arc(1, shoulderY - 23, 15.5, Math.PI * 0.75, Math.PI * 2.05); ctx.fill();
  ctx.fillRect(-14, shoulderY - 24, 6, 22);
  ctx.fillStyle = '#e8c84a';
  ctx.fillRect(-8, shoulderY - 9, 24, 8);
  const scarfWave = Math.sin(time * 3.2) * 4;
  ctx.beginPath();
  ctx.moveTo(-8, shoulderY - 4);
  ctx.quadraticCurveTo(-26, shoulderY + 6 + scarfWave, -34, shoulderY + 20 + scarfWave);
  ctx.lineTo(-24, shoulderY + 24 + scarfWave);
  ctx.quadraticCurveTo(-16, shoulderY + 10, -4, shoulderY + 2);
  ctx.closePath(); ctx.fill();
  // rod: handle at hands, tip flexes toward the fish under bend
  const handX = 26, handY = shoulderY + 26;
  const rodLen = 252;
  const tipX = handX + Math.cos(aimAngle) * rodLen;
  const tipY = handY + Math.sin(aimAngle) * rodLen + bend * 74;
  const midX = handX + Math.cos(aimAngle) * rodLen * 0.55;
  const midY = handY + Math.sin(aimAngle) * rodLen * 0.55 + bend * 30;
  // arms to the handle
  ctx.strokeStyle = '#9c4430';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(10, shoulderY + 12); ctx.lineTo(handX - 4, handY + 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(8, shoulderY + 20); ctx.lineTo(handX + 14, handY - 6); ctx.stroke();
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath(); ctx.arc(handX - 2, handY + 3, 5.5, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(handX + 15, handY - 7, 5.5, 0, 6.29); ctx.fill();
  // blank + guides + reel
  ctx.strokeStyle = '#4a3220';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(handX - 22, handY + 12); ctx.lineTo(handX + 26, handY - 10); ctx.stroke();
  ctx.strokeStyle = '#6e4a26';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(handX + 18, handY - 7);
  ctx.quadraticCurveTo(midX, midY, tipX, tipY);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(220,220,230,.8)';
  ctx.lineWidth = 1.4;
  for (const t of [0.35, 0.55, 0.75, 0.92]) {
    const gx = lerp(handX + 18, tipX, t) + (midX - (handX + tipX) / 2) * 2 * t * (1 - t);
    const gy = lerp(handY - 7, tipY, t) + (midY - (handY + tipY) / 2) * 2 * t * (1 - t) + 4;
    ctx.beginPath(); ctx.arc(gx, gy, 3.2, 0, 6.29); ctx.stroke();
  }
  ctx.fillStyle = '#c9a24a';
  ctx.beginPath(); ctx.arc(handX + 2, handY + 13, 9, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#8a6a24';
  ctx.beginPath(); ctx.arc(handX + 2, handY + 13, 4.5, 0, 6.29); ctx.fill();
  if (reeling) {
    const a = time * 14;
    ctx.strokeStyle = '#e8dcc0';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(handX + 2, handY + 13);
    ctx.lineTo(handX + 2 + Math.cos(a) * 13, handY + 13 + Math.sin(a) * 13);
    ctx.stroke();
  }
  ctx.restore();
  return { tipX: x + tipX, tipY, handX: x + handX, handY };
}

export function drawFireflies(ctx, pal, time) {
  const a = Math.max(pal.dusk, pal.dawn * 0.7);
  if (a < 0.08) return;
  const r = makeRng(5150);
  for (let i = 0; i < 26; i++) {
    const bx = 80 + r() * 1120, by = 380 + r() * 240, ph = r() * 6.28;
    const x = bx + Math.sin(time * 0.5 + ph) * 26;
    const y = by + Math.cos(time * 0.7 + ph * 2) * 14;
    const glow = 0.35 + 0.65 * Math.abs(Math.sin(time * 1.6 + ph * 3));
    ctx.fillStyle = `rgba(255,240,160,${0.75 * a * glow})`;
    ctx.beginPath(); ctx.arc(x, y, 2.1, 0, 6.29); ctx.fill();
    ctx.fillStyle = `rgba(255,240,160,${0.16 * a * glow})`;
    ctx.beginPath(); ctx.arc(x, y, 7, 0, 6.29); ctx.fill();
  }
}
