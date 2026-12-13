// Lanternmere — one dawn-to-dusk day on a lantern pier.
// Aim with the mouse, hold to charge the cast, watch the bobber, hook on the
// bite, then read the fish: reel while it rests, give line while it runs.
// Spots, lures, weather and the hour all change what bites; the creel log
// counts every catch and the shop turns a good day into better gear.
import { makeRng, seedFromLocation, clamp, lerp, css } from './rng.js';
import { SPECIES, LURES, SPOTS, GEAR, pickSpecies, rollWeight, fishValue, drawFish } from './fish.js';
import { W, H, WATER_Y, palette, drawSky, drawHills, drawWater, drawPier, drawAngler, drawFireflies } from './world.js';
import { ensureAudio, toggleMute, isMuted, sfx } from './audio.js';

const canvas = document.getElementById('lake');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const rng = makeRng(seedFromLocation());
const SCENE = params.get('scene') || '';
const DECK_Y = 596;
const ANGLER_X = [150, 282, 402];
const CASTS_PER_DAY = 24;

const store = {
  load() { try { return JSON.parse(localStorage.getItem('lanternmere') || '{}'); } catch { return {}; } },
  save(v) { try { localStorage.setItem('lanternmere', JSON.stringify(v)); } catch { /* private mode */ } },
};
const saved = store.load();

const G = {
  state: 'title', overlay: null, time: 0, dayT: 0.06, day: saved.day || 1,
  castsLeft: CASTS_PER_DAY, spot: 1, lure: 'worm', weather: 'clear', weatherCasts: 0,
  wallet: saved.wallet || 0, gear: saved.gear || {}, bestDay: saved.bestDay || 0,
  creel: [], dayWorth: 0, combo: 0, bestCombo: 0, escaped: 0,
  mouse: { x: 900, y: 300, down: false }, aim: -0.62, power: 0, chargeDir: 1,
  bobber: null, castAnim: null, wait: null, fight: null, caught: null,
  ripples: [], particles: [], floaters: [], shadows: [], message: '', messageT: 0,
  sweetX: 880, shake: 0, reelClickT: 0, dayEnded: false,
};
const hasGear = id => !!G.gear[id];
const creelCount = () => G.creel.length;

function persist() {
  store.save({ day: G.day, wallet: G.wallet, gear: G.gear, bestDay: G.bestDay });
}
function say(text, seconds = 2.6) { G.message = text; G.messageT = seconds; }
function clockText() {
  const mins = Math.round(lerp(5 * 60 + 40, 20 * 60 + 20, G.dayT));
  return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
}
function phaseName() {
  if (G.dayT < 0.14) return 'first light';
  if (G.dayT < 0.42) return 'morning';
  if (G.dayT < 0.66) return 'afternoon';
  if (G.dayT < 0.86) return 'golden hour';
  return 'lantern dark';
}

// ------------------------------------------------------------------ day flow
function newDay() {
  G.dayT = 0.04; G.castsLeft = CASTS_PER_DAY; G.creel = []; G.dayWorth = 0;
  G.combo = 0; G.bestCombo = 0; G.escaped = 0; G.dayEnded = false;
  G.state = 'aim'; G.overlay = null; G.bobber = null; G.fight = null; G.caught = null;
  G.weather = ['clear', 'breeze', 'clear', 'rain'][Math.floor(rng() * 4)];
  G.weatherCasts = 0;
  rollSweetSpot();
  say(`Day ${G.day} on Lanternmere. The lanterns are still lit — cast while the mist lasts.`, 4);
}
function rollSweetSpot() { G.sweetX = 600 + rng() * 540; }
function advanceTime(amount) {
  G.dayT = clamp(G.dayT + amount, 0, 1);
  G.weatherCasts++;
  if (G.weatherCasts >= 6) {
    G.weatherCasts = 0;
    const next = ['clear', 'breeze', 'rain', 'clear'][Math.floor(rng() * 4)];
    if (next !== G.weather) {
      G.weather = next;
      say(next === 'rain' ? 'Rain stipples the lake — fish feed boldly, worth +20%.'
        : next === 'breeze' ? 'A breeze riffles the surface. Bites come quicker.'
        : 'The lake settles glassy and calm.', 3.4);
    }
  }
}
function endDay() {
  G.dayEnded = true;
  G.state = 'dayend';
  if (G.dayWorth > G.bestDay) G.bestDay = G.dayWorth;
  persist();
}

// ------------------------------------------------------------------ casting
function startCharge() {
  if (G.state !== 'aim' || G.overlay) return;
  G.state = 'charging'; G.power = 0; G.chargeDir = 1;
}
function releaseCast() {
  if (G.state !== 'charging') return;
  const reach = hasGear('rod') ? 1.12 : 1;
  const targetX = clamp(ANGLER_X[G.spot] + 230 + G.power * 640 * reach, 520, 1210);
  const targetY = WATER_Y + 66 + G.power * 150 + rng() * 26;
  G.castAnim = {
    t: 0, dur: 0.85, fromX: ANGLER_X[G.spot] + 210, fromY: DECK_Y - 210,
    toX: targetX, toY: targetY, power: G.power,
  };
  G.state = 'casting';
  G.castsLeft--;
  sfx.cast();
}
function landCast() {
  const c = G.castAnim;
  G.castAnim = null;
  const sweet = Math.abs(c.toX - G.sweetX) < 56;
  G.bobber = { x: c.toX, y: c.toY, dip: 0, power: c.power, sweet };
  splash(c.toX, c.toY, sweet ? 26 : 14);
  ripple(c.toX, c.toY, sweet ? 90 : 56);
  sfx.plip();
  if (sweet) { say('Right in the feeding ring! Whatever bites will be bigger.', 2.8); floater(c.toX, c.toY - 34, 'SWEET SPOT', '#ffe9a8'); }
  const spot = SPOTS[G.spot];
  const baseWait = spot.depth === 'deep' ? 5.2 : spot.depth === 'shallow' ? 2.6 : 3.8;
  let wait = baseWait * (0.55 + rng() * 0.9);
  if (G.weather === 'breeze') wait *= 0.78;
  if (G.weather === 'rain') wait *= 0.85;
  if (hasGear('lantern') && G.dayT > 0.7) wait *= 0.55;
  G.wait = { t: 0, biteAt: wait, nibbles: 0, nextNibble: 0.9 + rng() * 1.4, biteWindow: 0 };
  G.state = 'waiting';
  advanceTime(0.012);
}
function hookAttempt() {
  if (G.state === 'waiting') {
    // struck at a nibble: the fish bolts
    splash(G.bobber.x, G.bobber.y, 18);
    say('Too soon — that was only a nibble. Wait for the bobber to plunge.', 3);
    G.combo = 0;
    finishCast();
    return;
  }
  if (G.state !== 'bite') return;
  const spot = SPOTS[G.spot];
  const sp = pickSpecies(rng, spot, G.lure, G.dayT, G.bobber.power);
  let kg = rollWeight(rng, sp);
  if (G.bobber.sweet) kg = Math.min(sp.kg[1] * 1.15, kg * 1.45);
  const startDist = 0.55 + G.bobber.power * 0.4;
  G.fight = {
    sp, kg, dist: startDist, tension: 0.25, stamina: 1, phase: 'rest',
    phaseT: 0, phaseDur: 1.1, x: G.bobber.x, y: G.bobber.y, leap: 0, leapT: 0,
    warned: '', perfect: G.wait.biteWindow < 0.35,
  };
  G.state = 'fight';
  G.bobber = null;
  splash(G.fight.x, G.fight.y, 34);
  sfx.bite();
  say(G.fight.perfect ? `Perfect hook! Something strong — a ${sp.name} by the feel of it.`
    : `Hooked! A ${sp.name} — read its runs, do not just hold.`, 3.2);
}
function finishCast() {
  G.bobber = null; G.wait = null; G.fight = null;
  if (G.castsLeft <= 0) { endDay(); return; }
  G.state = 'aim';
  rollSweetSpot();
}
function landFish() {
  const f = G.fight;
  G.combo++;
  G.bestCombo = Math.max(G.bestCombo, G.combo);
  let value = fishValue(f.sp, f.kg, hasGear('creel'));
  if (G.weather === 'rain') value = Math.round(value * 1.2);
  const comboBonus = Math.round(value * Math.min(0.5, (G.combo - 1) * 0.1));
  value += comboBonus;
  const entry = { sp: f.sp, kg: f.kg, value, spot: SPOTS[G.spot].name, clock: clockText() };
  G.creel.push(entry);
  G.dayWorth += value;
  G.wallet += value;
  G.caught = { ...entry, combo: G.combo, comboBonus, t: 0 };
  G.fight = null;
  G.state = 'caught';
  splash(ANGLER_X[G.spot] + 120, DECK_Y + 30, 30);
  sfx.caught(f.kg > 2.5 || f.sp.id === 'king');
  sfx.coin();
  persist();
}
function loseFish(reason) {
  const f = G.fight;
  G.escaped++;
  G.combo = 0;
  splash(f.x, f.y, 26);
  if (reason === 'snap') { sfx.snap(); G.shake = 0.35; say(`The line sang, then snapped — the ${f.sp.name} is gone. Ease off in the red.`, 3.6); }
  else say(`It threw the hook and melted into the deep. The ${f.sp.name} wins this one.`, 3.4);
  finishCast();
}

// ------------------------------------------------------------------ fight
function updateFight(dt, reeling) {
  const f = G.fight;
  f.phaseT += dt;
  const strength = f.sp.fight * (0.55 + f.kg / Math.max(1, f.sp.kg[1])) * (0.45 + f.stamina * 0.55);
  if (f.phaseT >= f.phaseDur) {
    f.phaseT = 0;
    const roll = rng();
    if (f.sp.pattern === 'jumper' && roll < 0.42) { f.phase = 'jump'; f.phaseDur = 0.85; f.leapT = 0; }
    else if (f.sp.pattern === 'diver' && roll < 0.5) { f.phase = 'dive'; f.phaseDur = 1.3 + rng() * 0.8; }
    else if (f.sp.pattern === 'spinner' && roll < 0.45) { f.phase = 'spin'; f.phaseDur = 1.1; }
    else if (roll < 0.55) { f.phase = 'run'; f.phaseDur = (0.9 + rng() * 1.1) / Math.max(0.5, strength); }
    else { f.phase = 'rest'; f.phaseDur = 1.2 + rng() * 1.3; }
    f.warned = f.phase === 'run' ? 'IT RUNS — GIVE LINE!' : f.phase === 'jump' ? 'IT LEAPS — SLACKEN!' :
      f.phase === 'dive' ? 'IT DIVES DEEP — HOLD STEADY' : f.phase === 'spin' ? 'IT SPINS — PULSE THE REEL' : 'IT TIRES — REEL NOW';
  }
  const danger = f.phase === 'run' || f.phase === 'jump';
  const reelSpeed = (hasGear('reel') ? 0.21 : 0.155) * (1.25 - f.sp.fight * 0.32);
  if (reeling) {
    const gain = f.phase === 'rest' ? 1 : f.phase === 'dive' ? 0.45 : f.phase === 'spin' ? 0.7 : 0.22;
    f.dist -= reelSpeed * gain * dt;
    let spike = danger ? 0.85 : f.phase === 'dive' ? 0.5 : 0.34;
    if (hasGear('rod')) spike *= 0.78;
    f.tension += spike * strength * dt;
    f.stamina -= dt * (danger ? 0.05 : 0.11);
    G.reelClickT -= dt;
    if (G.reelClickT <= 0) { G.reelClickT = 0.09; sfx.reelClick(f.tension); }
    if (f.tension > 0.82 && rng() < dt * 6) sfx.creak(f.tension);
  } else {
    f.tension -= dt * 0.85;
    if (danger) { f.dist += dt * 0.11 * strength; f.stamina -= dt * 0.045; }
    else f.stamina = Math.min(1, f.stamina + dt * 0.035);
  }
  f.tension = clamp(f.tension, 0, 1.25);
  const snapAt = hasGear('line') ? 1.18 : 1.02;
  if (f.tension >= snapAt) { loseFish('snap'); return; }
  if (f.dist >= 1.18) { loseFish('escape'); return; }
  if (f.dist <= 0.04) { landFish(); return; }
  // fish position: distance maps across the water, leaps arc out of it
  const nearX = ANGLER_X[G.spot] + 150;
  f.x = lerp(nearX, 1130, clamp(f.dist, 0, 1.1));
  const baseY = WATER_Y + 92 + clamp(f.dist, 0, 1) * 120;
  if (f.phase === 'jump') {
    f.leapT += dt / f.phaseDur;
    f.leap = Math.sin(clamp(f.leapT, 0, 1) * Math.PI);
    if (rng() < dt * 22) splash(f.x, baseY, 3);
  } else f.leap = Math.max(0, f.leap - dt * 3);
  f.y = baseY - f.leap * 128 + (f.phase === 'dive' ? 34 : 0) + Math.sin(G.time * 6) * 3;
  if (rng() < dt * (danger ? 14 : 5)) splash(f.x, baseY, 2);
}

// ------------------------------------------------------------------ fx
function splash(x, y, n) {
  for (let i = 0; i < n; i++) {
    G.particles.push({
      x, y, vx: (rng() - 0.5) * 190, vy: -60 - rng() * 190,
      life: 0.5 + rng() * 0.5, t: 0, r: 1.4 + rng() * 2.6,
    });
  }
}
function ripple(x, y, maxR) { G.ripples.push({ x, y, r: 6, maxR, t: 0 }); }
function floater(x, y, text, color) { G.floaters.push({ x, y, text, color, t: 0 }); }
function updateFx(dt) {
  for (const p of G.particles) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 620 * dt; }
  G.particles = G.particles.filter(p => p.t < p.life);
  for (const r of G.ripples) { r.t += dt; r.r = lerp(6, r.maxR, clamp(r.t / 1.6, 0, 1)); }
  G.ripples = G.ripples.filter(r => r.t < 1.6);
  for (const f of G.floaters) { f.t += dt; f.y -= dt * 34; }
  G.floaters = G.floaters.filter(f => f.t < 1.8);
  if (G.messageT > 0) G.messageT -= dt;
  if (G.shake > 0) G.shake -= dt;
  // ambient fish shadows cruising under the surface
  if (G.shadows.length < 5 && rng() < dt * 0.5) {
    G.shadows.push({ x: 520 + rng() * 700, y: WATER_Y + 70 + rng() * 210, dir: rng() < 0.5 ? -1 : 1, sp: SPECIES[Math.floor(rng() * 6)], len: 44 + rng() * 60, ph: rng() * 6.28 });
  }
  for (const s of G.shadows) { s.x += s.dir * dt * 26; s.y += Math.sin(G.time * 1.3 + s.ph) * dt * 7; }
  G.shadows = G.shadows.filter(s => s.x > 430 && s.x < 1320);
}

// ------------------------------------------------------------------ update
function update(dt) {
  G.time += dt;
  updateFx(dt);
  if (G.overlay || G.state === 'title' || G.state === 'dayend') return;
  const reeling = G.mouse.down || keys.has(' ');
  if (G.state === 'aim') {
    const hx = ANGLER_X[G.spot] + 26, hy = DECK_Y - 82;
    G.aim = clamp(Math.atan2(G.mouse.y - hy, Math.max(60, G.mouse.x - hx)), -1.25, -0.12);
  } else if (G.state === 'charging') {
    G.power += G.chargeDir * dt * 0.85;
    if (G.power >= 1) { G.power = 1; G.chargeDir = -1; }
    if (G.power <= 0) { G.power = 0; G.chargeDir = 1; }
  } else if (G.state === 'casting') {
    G.castAnim.t += dt;
    if (G.castAnim.t >= G.castAnim.dur) landCast();
  } else if (G.state === 'waiting') {
    const w = G.wait;
    w.t += dt;
    G.bobber.dip = Math.max(0, G.bobber.dip - dt * 3);
    if (w.t > w.nextNibble && w.t < w.biteAt - 0.4) {
      w.nextNibble = w.t + 0.8 + rng() * 1.6;
      w.nibbles++;
      G.bobber.dip = 0.45;
      ripple(G.bobber.x, G.bobber.y, 34);
      sfx.plip();
    }
    if (w.t >= w.biteAt) {
      G.state = 'bite';
      w.biteWindow = 0;
      G.bobber.dip = 1;
      splash(G.bobber.x, G.bobber.y, 20);
      ripple(G.bobber.x, G.bobber.y, 70);
      sfx.bite();
    }
  } else if (G.state === 'bite') {
    G.wait.biteWindow += dt;
    G.bobber.dip = 1;
    if (rng() < dt * 16) splash(G.bobber.x, G.bobber.y, 2);
    if (G.wait.biteWindow > 1.05) {
      say('It spat the hook and was gone. Strike the moment the bobber plunges!', 3.2);
      G.combo = 0;
      finishCast();
    }
  } else if (G.state === 'fight') {
    updateFight(dt, reeling);
  } else if (G.state === 'caught') {
    G.caught.t += dt;
  }
}

// ------------------------------------------------------------------ drawing
function panel(x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = `rgba(16,24,42,${alpha})`;
  ctx.strokeStyle = 'rgba(255,214,150,.4)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill(); ctx.stroke();
}
function text(str, x, y, size, color = '#f7ead2', align = 'left', weight = '') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px Georgia, serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function drawLine(tipX, tipY) {
  ctx.strokeStyle = 'rgba(245,248,255,.85)';
  ctx.lineWidth = 1.5;
  if (G.state === 'casting' && G.castAnim) {
    const c = G.castAnim, t = clamp(c.t / c.dur, 0, 1);
    const bx = lerp(c.fromX, c.toX, t);
    const by = lerp(c.fromY, c.toY, t) - Math.sin(t * Math.PI) * 190;
    ctx.beginPath(); ctx.moveTo(tipX, tipY);
    ctx.quadraticCurveTo((tipX + bx) / 2, Math.min(tipY, by) - 30, bx, by);
    ctx.stroke();
    drawBobber(bx, by, 0);
  } else if (G.bobber && (G.state === 'waiting' || G.state === 'bite')) {
    const b = G.bobber;
    const by = b.y + Math.sin(G.time * 2.1) * 2.4 + b.dip * 13;
    ctx.beginPath(); ctx.moveTo(tipX, tipY);
    ctx.quadraticCurveTo((tipX + b.x) / 2, Math.min(tipY, by) + 46, b.x, by - 8);
    ctx.stroke();
    drawBobber(b.x, by, b.dip);
    if (G.state === 'bite') {
      const pulse = 1 + Math.sin(G.time * 16) * 0.14;
      ctx.save();
      ctx.translate(b.x, by - 62);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = '#ffd94a';
      ctx.strokeStyle = '#7a5212';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 21, 0, 6.29); ctx.fill(); ctx.stroke();
      text('!', 0, 2, 30, '#5a3a08', 'center', 'bold');
      ctx.restore();
    }
  } else if (G.state === 'fight' && G.fight) {
    const f = G.fight;
    const sag = (1 - f.tension) * 66;
    ctx.strokeStyle = f.tension > 0.82 ? 'rgba(255,120,90,.95)' : 'rgba(245,248,255,.9)';
    ctx.lineWidth = 1.4 + f.tension * 1.1;
    ctx.beginPath(); ctx.moveTo(tipX, tipY);
    ctx.quadraticCurveTo((tipX + f.x) / 2, (tipY + f.y) / 2 + sag, f.x - 8, f.y - 4);
    ctx.stroke();
  }
}
function drawBobber(x, y, dip) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(G.time * 2.4) * 0.16 + dip * 0.5);
  ctx.fillStyle = '#e4572e';
  ctx.beginPath(); ctx.arc(0, 0, 8, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#f7f2e2';
  ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI); ctx.fill();
  ctx.strokeStyle = '#7a3a1e'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(0, -20); ctx.stroke();
  ctx.fillStyle = '#ffd94a';
  ctx.beginPath(); ctx.arc(0, -22, 3.6, 0, 6.29); ctx.fill();
  ctx.restore();
}
function drawCreelPanel() {
  const x = 1006, y = 58, w = 256, h = 300;
  panel(x, y, w, h, 0.72);
  text("TODAY'S CREEL", x + 16, y + 24, 16, '#ffd98f', 'left', 'bold');
  text(`${creelCount()} fish`, x + w - 16, y + 24, 16, '#fff3d6', 'right', 'bold');
  text(`worth ${G.dayWorth} coins`, x + 16, y + 48, 15, '#bfe3d8');
  text(`wallet ${G.wallet}c`, x + w - 16, y + 48, 15, '#bfe3d8', 'right');
  ctx.strokeStyle = 'rgba(255,214,150,.3)';
  ctx.beginPath(); ctx.moveTo(x + 14, y + 64); ctx.lineTo(x + w - 14, y + 64); ctx.stroke();
  const rows = G.creel.slice(-6).reverse();
  if (!rows.length) {
    text('Nothing yet — the lake', x + 16, y + 92, 14.5, '#cbbfa4');
    text('is deciding about you.', x + 16, y + 114, 14.5, '#cbbfa4');
  }
  rows.forEach((e, i) => {
    const ry = y + 88 + i * 34;
    drawFish(ctx, e.sp, x + 42, ry, 46, 0, false, 1, Math.sin(G.time * 3 + i) * 0.2);
    text(e.sp.name, x + 74, ry - 7, 13.5, '#f7ead2');
    text(`${e.kg.toFixed(2)} kg · ${e.value}c`, x + 74, ry + 10, 12.5, '#c9d8c9');
  });
  const best = G.creel.reduce((a, e) => (!a || e.value > a.value ? e : a), null);
  if (best) text(`best: ${best.sp.name} ${best.value}c`, x + 16, y + h - 18, 13, '#ffd98f');
  text('Tab: log & shop', x + w - 16, y + h - 18, 12.5, '#9fb4c9', 'right');
}
function drawHud() {
  panel(14, 12, 700, 46, 0.66);
  text('LANTERNMERE', 30, 36, 19, '#ffd98f', 'left', 'bold');
  text(`Day ${G.day} · ${clockText()} ${phaseName()}`, 196, 36, 15.5, '#f7ead2');
  text(G.weather === 'rain' ? 'rain · fish +20%' : G.weather === 'breeze' ? 'breeze' : 'calm', 402, 36, 14.5, '#bfe3d8');
  // casts left as lantern pips
  for (let i = 0; i < CASTS_PER_DAY; i++) {
    ctx.fillStyle = i < G.castsLeft ? '#ffce78' : 'rgba(255,255,255,.16)';
    ctx.beginPath(); ctx.arc(520 + (i % 12) * 14, 27 + Math.floor(i / 12) * 17, 4.4, 0, 6.29); ctx.fill();
  }
  text('casts', 694, 36, 12.5, '#9fb4c9', 'right');
  if (G.combo >= 2) {
    panel(14, 66, 196, 34, 0.66);
    text(`combo ×${G.combo}  +${Math.min(50, (G.combo - 1) * 10)}%`, 28, 84, 15, '#ffd94a', 'left', 'bold');
  }
  drawCreelPanel();
  // bottom bar: lures, spot, prompt
  panel(14, H - 58, 1252, 46, 0.7);
  LURES.forEach((lure, i) => {
    const x = 28 + i * 138;
    const active = G.lure === lure.id;
    ctx.fillStyle = active ? 'rgba(255,206,120,.28)' : 'rgba(255,255,255,.05)';
    ctx.strokeStyle = active ? '#ffce78' : 'rgba(255,255,255,.18)';
    ctx.beginPath(); ctx.roundRect(x, H - 50, 128, 30, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = lure.color;
    ctx.beginPath(); ctx.arc(x + 16, H - 35, 6, 0, 6.29); ctx.fill();
    text(`${lure.key} ${lure.name}`, x + 28, H - 35, 13.5, active ? '#fff3d6' : '#cbbfa4');
  });
  text(`◀ ${SPOTS[G.spot].name} ▶`, 700, H - 42, 15, '#ffd98f', 'center', 'bold');
  text(SPOTS[G.spot].note, 700, H - 23, 12, '#9fb4c9', 'center');
  text(isMuted() ? 'M: sound off' : 'M: sound · H: help · P: pause', 1250, H - 35, 12.5, '#9fb4c9', 'right');
  if (G.messageT > 0 && G.message) {
    ctx.font = '16px Georgia, serif';
    const wdt = Math.min(880, ctx.measureText(G.message).width + 44);
    panel(W / 2 - wdt / 2, 66, wdt, 38, 0.78);
    text(G.message, W / 2, 86, 16, '#fff3d6', 'center');
  }
}
function drawPromptAndMeters() {
  if (G.state === 'aim') {
    text('Move mouse to aim · HOLD mouse/Space to charge · release to cast', W / 2, H - 84, 16.5, '#fff3d6', 'center', 'bold');
    // feeding ring on the water
    const pulse = 46 + Math.sin(G.time * 2.6) * 7;
    ctx.strokeStyle = 'rgba(255,233,168,.85)';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(G.sweetX, WATER_Y + 138, pulse * 1.5, pulse * 0.42, 0, 0, 6.29); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,233,168,.4)';
    ctx.beginPath(); ctx.ellipse(G.sweetX, WATER_Y + 138, pulse * 2.1, pulse * 0.6, 0, 0, 6.29); ctx.stroke();
    text('feeding ring', G.sweetX, WATER_Y + 138, 13, 'rgba(255,243,214,.9)', 'center', 'italic');
  } else if (G.state === 'charging') {
    const x = W / 2 - 220, y = H - 104;
    panel(x - 14, y - 26, 468, 52, 0.8);
    text('CAST POWER', x, y - 12, 13, '#ffd98f', 'left', 'bold');
    ctx.fillStyle = 'rgba(255,255,255,.14)';
    ctx.beginPath(); ctx.roundRect(x, y + 2, 440, 15, 7); ctx.fill();
    const grad = ctx.createLinearGradient(x, 0, x + 440, 0);
    grad.addColorStop(0, '#7fc97f'); grad.addColorStop(0.65, '#ffd94a'); grad.addColorStop(1, '#e4572e');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.roundRect(x, y + 2, 440 * G.power, 15, 7); ctx.fill();
    // sweet-spot tick: the power that lands in the ring from here
    const sweetPower = clamp((G.sweetX - ANGLER_X[G.spot] - 230) / 640, 0, 1);
    ctx.fillStyle = '#fff';
    ctx.fillRect(x + 440 * sweetPower - 1.5, y - 2, 3, 23);
    text('release in the white tick for the ring', x + 440, y - 12, 12.5, '#cbbfa4', 'right');
  } else if (G.state === 'waiting') {
    text(G.wait.nibbles ? 'Nibbles… wait for the plunge, then CLICK / Space to hook' : 'Watch the bobber…', W / 2, H - 84, 16.5, '#fff3d6', 'center', 'bold');
  } else if (G.state === 'bite') {
    text('STRIKE! Click or Space — now!', W / 2, H - 84, 21, '#ffd94a', 'center', 'bold');
  } else if (G.state === 'fight' && G.fight) {
    const f = G.fight;
    const x = W / 2 - 260, y = H - 118;
    panel(x - 16, y - 34, 552, 86, 0.82);
    text(f.warned || 'Read the fish', W / 2, y - 18, 17, f.phase === 'rest' ? '#a8e6a1' : '#ffb08a', 'center', 'bold');
    text('TENSION', x, y + 8, 12.5, '#ffd98f', 'left', 'bold');
    ctx.fillStyle = 'rgba(255,255,255,.14)';
    ctx.beginPath(); ctx.roundRect(x + 86, y, 330, 16, 8); ctx.fill();
    const dangerAt = hasGear('line') ? 0.86 : 0.8;
    ctx.fillStyle = 'rgba(228,87,46,.55)';
    ctx.beginPath(); ctx.roundRect(x + 86 + 330 * dangerAt, y, 330 * (1 - dangerAt), 16, 8); ctx.fill();
    ctx.fillStyle = f.tension > 0.8 ? '#ff6a4a' : f.tension > 0.55 ? '#ffd94a' : '#7fc97f';
    ctx.beginPath(); ctx.roundRect(x + 86, y, 330 * clamp(f.tension, 0, 1), 16, 8); ctx.fill();
    text(f.tension > 0.8 ? 'EASE OFF!' : '', x + 428, y + 8, 13, '#ff8a6a', 'left', 'bold');
    text('DISTANCE', x, y + 34, 12.5, '#ffd98f', 'left', 'bold');
    ctx.fillStyle = 'rgba(255,255,255,.14)';
    ctx.beginPath(); ctx.roundRect(x + 86, y + 26, 330, 13, 6); ctx.fill();
    ctx.fillStyle = '#7fb6c9';
    ctx.beginPath(); ctx.roundRect(x + 86, y + 26, 330 * clamp(f.dist, 0, 1), 13, 6); ctx.fill();
    text('hold to reel · release on runs', x + 428, y + 34, 12.5, '#cbbfa4', 'left');
  }
}
function drawOverlays() {
  if (G.state === 'title') {
    ctx.fillStyle = 'rgba(10,16,32,.34)';
    ctx.fillRect(0, 0, W, H);
    panel(W / 2 - 380, 96, 760, 430, 0.82);
    text('LANTERNMERE', W / 2, 168, 64, '#ffd98f', 'center', 'bold');
    text('one dawn-to-dusk day on a lantern pier', W / 2, 212, 20, '#f7ead2', 'center', 'italic');
    const lines = [
      'Aim with the mouse. HOLD to charge the cast, release into the feeding ring.',
      'Watch the bobber: nibbles tease, the plunge means STRIKE (click / Space).',
      'Then read the fish — reel while it rests, give line while it runs or leaps.',
      'A/D move between The Reeds, Lantern Deep and Split Rocks. 1–4 change lure.',
      '24 casts from first light to lantern dark. Tab opens the creel log & shop.',
      'Rain, breeze, dusk and the right lure all change what is down there.',
    ];
    lines.forEach((l, i) => text(l, W / 2, 258 + i * 30, 16.5, '#e8dcc2', 'center'));
    if (G.bestDay) text(`best day so far: ${G.bestDay} coins · wallet ${G.wallet}c`, W / 2, 452, 15, '#bfe3d8', 'center');
    const pulse = 0.75 + Math.sin(G.time * 3) * 0.25;
    ctx.globalAlpha = pulse;
    text('Click or press Enter to start Day ' + G.day, W / 2, 492, 21, '#ffd94a', 'center', 'bold');
    ctx.globalAlpha = 1;
    return;
  }
  if (G.state === 'caught' && G.caught) {
    const c = G.caught;
    const pop = clamp(c.t / 0.35, 0, 1);
    ctx.save();
    ctx.translate(W / 2, 330);
    ctx.scale(0.8 + pop * 0.2, 0.8 + pop * 0.2);
    panel(-300, -168, 600, 336, 0.9);
    text('CAUGHT!', 0, -128, 30, '#ffd94a', 'center', 'bold');
    drawFish(ctx, c.sp, 0, -48, 238, -0.06, false, 1, Math.sin(G.time * 7) * 0.5);
    text(c.sp.name, 0, 22, 30, '#fff3d6', 'center', 'bold');
    text(`${c.kg.toFixed(2)} kg · ${c.spot} · ${c.clock}`, 0, 56, 16.5, '#cbbfa4', 'center');
    text(`+${c.value} coins${c.comboBonus ? `  (combo ×${c.combo} bonus +${c.comboBonus})` : ''}`, 0, 90, 21, '#a8e6a1', 'center', 'bold');
    text(`creel: ${creelCount()} fish · today worth ${G.dayWorth} coins · ${G.castsLeft} casts left`, 0, 120, 15, '#bfe3d8', 'center');
    text(G.castsLeft > 0 ? 'Click / Space to cast again' : 'Click / Space to see the day out', 0, 148, 14.5, '#9fb4c9', 'center');
    ctx.restore();
    return;
  }
  if (G.state === 'dayend') {
    ctx.fillStyle = 'rgba(10,16,32,.45)';
    ctx.fillRect(0, 0, W, H);
    panel(W / 2 - 360, 92, 720, 520, 0.92);
    text(`Day ${G.day} — lanterns out`, W / 2, 142, 34, '#ffd98f', 'center', 'bold');
    text(`${creelCount()} fish caught · ${G.escaped} got away · best combo ×${Math.max(1, G.bestCombo)}`, W / 2, 182, 17, '#f7ead2', 'center');
    text(`the day was worth ${G.dayWorth} coins`, W / 2, 218, 24, '#a8e6a1', 'center', 'bold');
    text(`wallet ${G.wallet}c · best day ${G.bestDay}c`, W / 2, 248, 15.5, '#bfe3d8', 'center');
    const tally = {};
    for (const e of G.creel) tally[e.sp.name] = (tally[e.sp.name] || 0) + 1;
    const rows = G.creel.slice().sort((a, b) => b.value - a.value).slice(0, 7);
    rows.forEach((e, i) => {
      const ry = 292 + i * 36;
      drawFish(ctx, e.sp, W / 2 - 240, ry, 64, 0, false, 1, 0);
      text(`${e.sp.name} — ${e.kg.toFixed(2)} kg at ${e.spot}, ${e.clock}`, W / 2 - 196, ry, 15.5, '#f7ead2');
      text(`${e.value}c`, W / 2 + 280, ry, 15.5, '#ffd98f', 'right', 'bold');
    });
    if (!rows.length) text('An empty creel, but the lake was beautiful. Tomorrow, then.', W / 2, 330, 16.5, '#cbbfa4', 'center', 'italic');
    text('Tab: spend coins in the shop · Enter: start the next dawn', W / 2, 576, 16, '#ffd94a', 'center', 'bold');
    return;
  }
  if (G.overlay === 'shop') drawShop();
  if (G.overlay === 'help') {
    panel(W / 2 - 360, 130, 720, 470, 0.94);
    text('How to fish Lanternmere', W / 2, 176, 28, '#ffd98f', 'center', 'bold');
    const lines = [
      ['Aim + cast', 'Mouse aims. Hold mouse/Space to charge, release to cast.'],
      ['Feeding ring', 'Land in the glowing ring: the fish that bites is bigger.'],
      ['Hook', 'Nibbles dip the bobber. The plunge + ! means strike at once.'],
      ['Fight', 'Hold to reel. Runs and leaps spike tension — release or snap.'],
      ['Patterns', 'Dashers run, jumpers leap, divers go deep, spinners twist.'],
      ['Spots (A/D)', 'Reeds = shallow & quick. Lantern Deep = slow & heavy.'],
      ['', 'Split Rocks = trout water.'],
      ['Lures (1–4)', 'Worm, Spinner, Dusk Fly, Glow Moth — match the fish.'],
      ['Day', '24 casts, dawn to dark. Dusk and rain wake the rare ones.'],
      ['Shop (Tab)', 'Spend coins on rod, line, reel, lantern and creel.'],
    ];
    lines.forEach(([a, b], i) => {
      text(a, W / 2 - 320, 222 + i * 34, 15.5, '#ffd98f', 'left', 'bold');
      text(b, W / 2 - 140, 222 + i * 34, 15.5, '#f7ead2');
    });
    text('H or Esc to close', W / 2, 572, 14, '#9fb4c9', 'center');
  }
  if (G.overlay === 'pause') {
    ctx.fillStyle = 'rgba(10,16,32,.5)';
    ctx.fillRect(0, 0, W, H);
    text('Paused — the lake waits', W / 2, 380, 34, '#ffd98f', 'center', 'bold');
    text('P or Esc to keep fishing', W / 2, 424, 16, '#f7ead2', 'center');
  }
}
const shopRects = [];
function drawShop() {
  ctx.fillStyle = 'rgba(10,16,32,.42)';
  ctx.fillRect(0, 0, W, H);
  panel(120, 84, 1040, 600, 0.95);
  text('Creel log & tackle shop', 160, 128, 30, '#ffd98f', 'left', 'bold');
  text(`wallet ${G.wallet} coins · today ${creelCount()} fish worth ${G.dayWorth}c`, 1120, 128, 16, '#bfe3d8', 'right');
  // log column
  text("TODAY'S LOG", 160, 168, 15, '#ffd98f', 'left', 'bold');
  const rows = G.creel.slice(-11).reverse();
  if (!rows.length) text('No fish yet today.', 160, 200, 15, '#cbbfa4');
  rows.forEach((e, i) => {
    const ry = 198 + i * 40;
    drawFish(ctx, e.sp, 192, ry, 50, 0, false, 1, 0);
    text(`${e.clock} ${e.sp.name}`, 238, ry - 8, 14.5, '#f7ead2');
    text(`${e.kg.toFixed(2)} kg · ${e.spot}`, 238, ry + 10, 12.5, '#9fb4c9');
    text(`${e.value}c`, 540, ry, 15, '#ffd98f', 'right', 'bold');
  });
  const totalKg = G.creel.reduce((a, e) => a + e.kg, 0);
  text(`total weight ${totalKg.toFixed(2)} kg · escaped ${G.escaped}`, 160, 652, 14.5, '#cbbfa4');
  // shop column
  text('GEAR — click to buy, yours for good', 600, 168, 15, '#ffd98f', 'left', 'bold');
  shopRects.length = 0;
  GEAR.forEach((item, i) => {
    const y = 188 + i * 86;
    const owned = hasGear(item.id);
    const afford = G.wallet >= item.price;
    ctx.fillStyle = owned ? 'rgba(127,201,127,.14)' : afford ? 'rgba(255,206,120,.1)' : 'rgba(255,255,255,.04)';
    ctx.strokeStyle = owned ? '#7fc97f' : afford ? '#ffce78' : 'rgba(255,255,255,.16)';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.roundRect(600, y, 520, 72, 10); ctx.fill(); ctx.stroke();
    shopRects.push({ x: 600, y, w: 520, h: 72, id: item.id });
    text(item.name, 624, y + 24, 18, '#fff3d6', 'left', 'bold');
    text(item.note, 624, y + 50, 14, '#cbbfa4');
    text(owned ? 'OWNED' : `${item.price}c`, 1096, y + 36, 17, owned ? '#a8e6a1' : afford ? '#ffd94a' : '#8a94a8', 'right', 'bold');
  });
  text('Tab or Esc to close · gear persists between days', 640, 652, 14, '#9fb4c9', 'center');
}
function draw() {
  const pal = palette(G.dayT);
  ctx.save();
  if (G.shake > 0) ctx.translate((rng() - 0.5) * G.shake * 22, (rng() - 0.5) * G.shake * 14);
  const { sunX } = drawSky(ctx, pal, G.dayT, G.time);
  drawHills(ctx, pal);
  drawWater(ctx, pal, G.time, sunX, G.weather);
  // cruising shadows under the surface
  for (const s of G.shadows) {
    drawFish(ctx, s.sp, s.x, s.y, s.len, 0, s.dir < 0, 0.3, Math.sin(G.time * 4 + s.ph) * 0.4);
  }
  // the hooked fish, under or leaping out of the water
  if (G.state === 'fight' && G.fight) {
    const f = G.fight;
    const len = 86 + f.kg * 20;
    const angle = f.leap > 0.05 ? -0.5 + f.leapT * 1.1 : Math.sin(G.time * 5) * 0.12;
    if (f.leap <= 0.05) {
      ctx.fillStyle = 'rgba(240,250,255,.25)';
      ctx.beginPath(); ctx.ellipse(f.x, WATER_Y + 92 + clamp(f.dist, 0, 1) * 120, len * 0.62, 13, 0, 0, 6.29); ctx.fill();
    }
    drawFish(ctx, f.sp, f.x, f.y, len, angle, true, f.leap > 0.05 ? 1 : 0.92, Math.sin(G.time * 11) * 0.8);
    if (f.leap > 0.05) {
      text(f.sp.name, f.x, f.y - len * 0.42, 16, '#fff3d6', 'center', 'bold italic');
    }
  }
  drawPier(ctx, pal, G.time, G.spot);
  const bend = G.state === 'fight' && G.fight ? clamp(G.fight.tension, 0, 1) * 0.9 + 0.15
    : G.state === 'charging' ? 0.12 + G.power * 0.3 : 0.06;
  const aimAngle = G.state === 'fight' ? -0.5 : G.aim;
  const rod = drawAngler(ctx, ANGLER_X[G.spot], DECK_Y + 22, aimAngle, bend, G.time, G.state === 'fight' && (G.mouse.down || keys.has(' ')));
  drawLine(rod.tipX, rod.tipY);
  // ripples + splash particles + floaters
  for (const r of G.ripples) {
    ctx.strokeStyle = `rgba(235,248,255,${0.55 * (1 - r.t / 1.6)})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r * 1.6, r.r * 0.46, 0, 0, 6.29); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(240,250,255,.9)';
  for (const p of G.particles) {
    ctx.globalAlpha = 1 - p.t / p.life;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of G.floaters) text(f.text, f.x, f.y, 17, f.color, 'center', 'bold');
  drawFireflies(ctx, pal, G.time);
  ctx.restore();
  drawHud();
  drawPromptAndMeters();
  drawOverlays();
}

// ------------------------------------------------------------------ input
const keys = new Set();
function canvasPos(ev) {
  const r = canvas.getBoundingClientRect();
  return { x: (ev.clientX - r.left) * W / r.width, y: (ev.clientY - r.top) * H / r.height };
}
function press() {
  ensureAudio();
  if (G.overlay === 'shop') {
    const hit = shopRects.find(r => G.mouse.x >= r.x && G.mouse.x <= r.x + r.w && G.mouse.y >= r.y && G.mouse.y <= r.y + r.h);
    if (hit) buyGear(hit.id);
    return;
  }
  if (G.overlay) return;
  if (G.state === 'title') { newDay(); return; }
  if (G.state === 'caught') { advanceTime(0.014); finishCast(); return; }
  if (G.state === 'dayend') return;
  if (G.state === 'aim') startCharge();
  else if (G.state === 'waiting' || G.state === 'bite') hookAttempt();
}
function release() {
  if (G.state === 'charging') releaseCast();
}
function buyGear(id) {
  const item = GEAR.find(g => g.id === id);
  if (!item || hasGear(id)) return;
  if (G.wallet < item.price) { say(`Not yet — ${item.name} costs ${item.price}c and the wallet holds ${G.wallet}c.`, 2.6); return; }
  G.wallet -= item.price;
  G.gear[id] = true;
  sfx.coin();
  say(`${item.name} is yours. ${item.note}.`, 3);
  persist();
}
canvas.addEventListener('pointermove', ev => { const p = canvasPos(ev); G.mouse.x = p.x; G.mouse.y = p.y; });
canvas.addEventListener('pointerdown', ev => {
  const p = canvasPos(ev); G.mouse.x = p.x; G.mouse.y = p.y; G.mouse.down = true;
  press();
});
window.addEventListener('pointerup', () => { G.mouse.down = false; release(); });
window.addEventListener('keydown', ev => {
  const k = ev.key.toLowerCase();
  if (k === 'tab') ev.preventDefault();
  if (ev.repeat) return;
  keys.add(k === ' ' ? ' ' : k);
  ensureAudio();
  if (k === 'm') { say(toggleMute() ? 'Sound off.' : 'Sound on — water, clicks and creaks.', 1.8); return; }
  if (k === 'tab') {
    G.overlay = G.overlay === 'shop' ? null : 'shop';
    sfx.ui();
    return;
  }
  if (k === 'h') { G.overlay = G.overlay === 'help' ? null : 'help'; return; }
  if (k === 'p') { G.overlay = G.overlay === 'pause' ? null : 'pause'; return; }
  if (k === 'escape') { G.overlay = null; return; }
  if (G.overlay) return;
  if (k === 'enter' && G.state === 'title') { newDay(); return; }
  if (k === 'enter' && G.state === 'dayend') { G.day++; persist(); newDay(); return; }
  if (k === ' ') {
    ev.preventDefault();
    if (G.state === 'caught') { advanceTime(0.014); finishCast(); }
    else if (G.state === 'aim') startCharge();
    else if (G.state === 'waiting' || G.state === 'bite') hookAttempt();
    return;
  }
  if (['1', '2', '3', '4'].includes(k) && (G.state === 'aim' || G.state === 'charging')) {
    G.lure = LURES[Number(k) - 1].id;
    say(`${LURES[Number(k) - 1].name} tied on — ${LURES[Number(k) - 1].note}.`, 2);
    sfx.ui();
    return;
  }
  if ((k === 'a' || k === 'arrowleft' || k === 'd' || k === 'arrowright') && G.state === 'aim') {
    const dir = (k === 'a' || k === 'arrowleft') ? -1 : 1;
    G.spot = clamp(G.spot + dir, 0, SPOTS.length - 1);
    say(`${SPOTS[G.spot].name} — ${SPOTS[G.spot].note}.`, 2.2);
    sfx.ui();
  }
});
window.addEventListener('keyup', ev => {
  const k = ev.key.toLowerCase();
  keys.delete(k === ' ' ? ' ' : k);
  if (k === ' ') release();
});

// ------------------------------------------------------------------ scenes
// ?scene= stages a real moment of the game (same code paths, seeded lake)
// so screenshots show true gameplay states; ?seed= replays a day.
function sampleCreel() {
  const picks = [[2, 1.84], [1, 0.72], [4, 3.1], [0, 0.31], [5, 1.62], [2, 2.3], [3, 2.05]];
  G.creel = picks.map(([i, kg], n) => {
    const sp = SPECIES[i];
    return { sp, kg, value: fishValue(sp, kg, false), spot: SPOTS[n % 3].name, clock: ['06:12', '07:03', '08:47', '10:15', '12:38', '15:02', '17:44'][n] };
  });
  G.dayWorth = G.creel.reduce((a, e) => a + e.value, 0);
  G.wallet = Math.max(G.wallet, 461);
  G.castsLeft = 9;
  G.combo = 3;
}
function stageScene(name) {
  G.time = 12.4;
  if (name === 'cover' || name === 'fight') {
    sampleCreel();
    G.dayT = 0.83; G.spot = 1; G.lure = 'fly'; G.state = 'fight';
    G.fight = {
      sp: SPECIES[2], kg: 2.42, dist: 0.52, tension: 0.68, stamina: 0.55,
      phase: 'jump', phaseT: 0.4, phaseDur: 0.85, x: 856, y: 468, leap: 0.96, leapT: 0.42,
      warned: 'IT LEAPS — SLACKEN!', perfect: true,
    };
    G.message = 'Aurora Trout on the line — golden hour, combo ×3';
    G.messageT = 99;
    for (let i = 0; i < 30; i++) splash(856 + (rng() - 0.5) * 120, 596 + rng() * 14, 1);
    ripple(856, 600, 110); ripple(856, 600, 64);
  } else if (name === 'wait') {
    sampleCreel();
    G.creel = G.creel.slice(0, 3);
    G.dayWorth = G.creel.reduce((a, e) => a + e.value, 0);
    G.castsLeft = 17; G.combo = 0; G.wallet = 196; G.aim = -0.42;
    G.dayT = 0.09; G.spot = 0; G.lure = 'worm'; G.state = 'waiting'; G.weather = 'clear';
    G.bobber = { x: 880, y: WATER_Y + 138, dip: 0.45, power: 0.62, sweet: true };
    G.wait = { t: 2, biteAt: 99, nibbles: 2, nextNibble: 99, biteWindow: 0 };
    G.shadows.push({ x: 790, y: WATER_Y + 168, dir: 1, sp: SPECIES[1], len: 74, ph: 1 });
    G.shadows.push({ x: 990, y: WATER_Y + 210, dir: -1, sp: SPECIES[2], len: 92, ph: 3 });
    ripple(880, WATER_Y + 140, 52); ripple(880, WATER_Y + 140, 88);
    G.message = 'First light at The Reeds — nibbles around the bobber';
    G.messageT = 99;
  } else if (name === 'caught') {
    sampleCreel();
    G.dayT = 0.62; G.spot = 2; G.lure = 'spinner'; G.state = 'caught';
    const sp = SPECIES[5];
    G.caught = { sp, kg: 2.68, value: 148, spot: 'Split Rocks', clock: '16:20', combo: 4, comboBonus: 34, t: 1 };
    G.message = ''; G.messageT = 0;
  } else if (name === 'shop') {
    sampleCreel();
    G.dayT = 0.9; G.spot = 1; G.lure = 'glow'; G.state = 'aim'; G.overlay = 'shop';
    G.gear = { rod: true };
    G.wallet = 243;
    G.message = ''; G.messageT = 0;
  } else if (name === 'title') {
    G.dayT = 0.8; G.state = 'title';
  }
}
if (SCENE) stageScene(SCENE);

// ------------------------------------------------------------------ loop
let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  if (SCENE && params.get('live') !== '1') {
    // staged screenshot moment: keep water, particles and fireflies alive
    // but hold the gameplay state exactly where stageScene put it
    G.time += dt;
    updateFx(dt);
  } else if (G.overlay !== 'pause') update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
