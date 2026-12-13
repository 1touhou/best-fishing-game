// Species, lures, pier spots and shop gear. Every fish fights differently:
// pattern drives the tension minigame in main.js, so reading the fish matters
// more than holding the button down.
export const SPECIES = [
  { id: 'minnow', name: 'Ember Minnow',   kg: [0.08, 0.4],  value: 6,   fight: 0.25, pattern: 'steady', body: '#e8a04c', belly: '#f7dcb0', fin: '#c96f2e', spots: '#fff3d6', depth: 'shallow', lure: 'worm' },
  { id: 'perch',  name: 'Lantern Perch',  kg: [0.3, 1.1],   value: 14,  fight: 0.45, pattern: 'dasher', body: '#d9b84a', belly: '#f3e5b8', fin: '#a86f24', spots: '#7a5a1e', depth: 'shallow', lure: 'spinner' },
  { id: 'trout',  name: 'Aurora Trout',   kg: [0.6, 2.6],   value: 30,  fight: 0.7,  pattern: 'jumper', body: '#7fb6c9', belly: '#e8f4f2', fin: '#e88ca0', spots: '#f2a7bb', depth: 'mid',     lure: 'fly' },
  { id: 'pike',   name: 'Reed Pike',      kg: [1.2, 4.5],   value: 44,  fight: 0.9,  pattern: 'dasher', body: '#6f9a5b', belly: '#e6ecc8', fin: '#46683a', spots: '#d8e6a8', depth: 'mid',     lure: 'spinner' },
  { id: 'cat',    name: 'Mudwhisker',     kg: [1.5, 6.0],   value: 52,  fight: 1.0,  pattern: 'diver',  body: '#6b6f8e', belly: '#c9cbe0', fin: '#454a6e', spots: '#9aa0c4', depth: 'deep',    lure: 'worm' },
  { id: 'koi',    name: 'Moon Koi',       kg: [0.8, 3.2],   value: 78,  fight: 0.8,  pattern: 'spinner',body: '#f2ede2', belly: '#ffffff', fin: '#e4572e', spots: '#e4572e', depth: 'mid',     lure: 'fly' },
  { id: 'eel',    name: 'Glass Eel',      kg: [0.5, 2.0],   value: 66,  fight: 1.1,  pattern: 'spinner',body: '#a8d8d0', belly: '#eefaf6', fin: '#5fa8a0', spots: '#ffffff', depth: 'deep',    lure: 'glow' },
  { id: 'king',   name: 'Old Lanternking',kg: [4.0, 11.0],  value: 160, fight: 1.5,  pattern: 'jumper', body: '#b8862e', belly: '#f7e3ae', fin: '#7a5212', spots: '#ffe9a8', depth: 'deep',    lure: 'glow' },
];

export const LURES = [
  { id: 'worm',    name: 'Worm',      key: '1', note: 'minnows & mudwhiskers', color: '#c96f8e' },
  { id: 'spinner', name: 'Spinner',   key: '2', note: 'perch & pike chase it', color: '#e8c84a' },
  { id: 'fly',     name: 'Dusk Fly',  key: '3', note: 'trout & koi rise to it', color: '#e88ca0' },
  { id: 'glow',    name: 'Glow Moth', key: '4', note: 'deep things, after dark', color: '#9fe8d8' },
];

export const SPOTS = [
  { id: 'reeds',   name: 'The Reeds',   depth: 'shallow', note: 'gentle water, quick bites' },
  { id: 'lantern', name: 'Lantern Deep',depth: 'deep',    note: 'slow, heavy, valuable' },
  { id: 'rocks',   name: 'Split Rocks', depth: 'mid',     note: 'trout water, snags bite back' },
];

export const GEAR = [
  { id: 'rod',     name: 'Willow Rod',    price: 60,  note: '+cast reach, softer tension spikes' },
  { id: 'line',    name: 'Braided Line',  price: 80,  note: 'tension danger zone shrinks' },
  { id: 'reel',    name: 'Brass Reel',    price: 110, note: 'reel in 35% faster' },
  { id: 'lantern', name: 'Storm Lantern', price: 90,  note: 'dusk bites come twice as often' },
  { id: 'creel',   name: 'Woven Creel',   price: 70,  note: 'every fish worth +15%' },
];

// Weight a species for a cast: spot depth, chosen lure, time of day and how
// far the cast landed all tilt the table, so spots and times matter.
export function pickSpecies(rng, spot, lureId, dayT, castPower) {
  let total = 0;
  const weights = SPECIES.map(sp => {
    let w = sp.id === 'king' ? 0.25 : 10 / (1 + sp.fight);
    if (sp.depth === spot.depth) w *= 2.6;
    if (sp.lure === lureId) w *= 2.4;
    if (castPower > 0.72 && sp.depth === 'deep') w *= 1.8;
    if (castPower < 0.35 && sp.depth === 'shallow') w *= 1.7;
    const dusk = dayT > 0.72 || dayT < 0.12;
    if (dusk && (sp.id === 'koi' || sp.id === 'eel' || sp.id === 'king')) w *= 2.2;
    if (!dusk && sp.id === 'king') w *= 0.3;
    total += w;
    return w;
  });
  let roll = rng() * total;
  for (let i = 0; i < SPECIES.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return SPECIES[i];
  }
  return SPECIES[0];
}

export function rollWeight(rng, sp) {
  const t = Math.pow(rng(), 1.6); // most fish modest, a few memorable
  return sp.kg[0] + (sp.kg[1] - sp.kg[0]) * t;
}
export function fishValue(sp, kg, creelBonus) {
  const sizeBonus = 1 + (kg - sp.kg[0]) / Math.max(0.01, sp.kg[1] - sp.kg[0]) * 1.6;
  return Math.max(1, Math.round(sp.value * sizeBonus * (creelBonus ? 1.15 : 1)));
}

// One vector fish, painted per species: body, belly, fins, spots, eye, gill.
// angle in radians, flip = facing left. Used in the water, leaping, in the
// creel log and on the catch card, so a species always looks like itself.
export function drawFish(ctx, sp, x, y, len, angle, flip, alpha = 1, bend = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(flip ? -1 : 1, 1);
  ctx.globalAlpha = alpha;
  const h = len * (sp.id === 'eel' ? 0.13 : 0.255);
  // tail, wagging with bend
  ctx.fillStyle = sp.fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.42, 0);
  ctx.quadraticCurveTo(-len * 0.62, -h * 0.9 + bend * len * 0.1, -len * 0.68, -h * 0.75 + bend * len * 0.16);
  ctx.quadraticCurveTo(-len * 0.58, bend * len * 0.1, -len * 0.68, h * 0.75 + bend * len * 0.16);
  ctx.quadraticCurveTo(-len * 0.62, h * 0.9 + bend * len * 0.1, -len * 0.42, 0);
  ctx.fill();
  // body
  const grad = ctx.createLinearGradient(0, -h, 0, h);
  grad.addColorStop(0, sp.body);
  grad.addColorStop(0.62, sp.body);
  grad.addColorStop(1, sp.belly);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(len * 0.5, 0);
  ctx.quadraticCurveTo(len * 0.28, -h, -len * 0.1, -h * 0.82);
  ctx.quadraticCurveTo(-len * 0.44, -h * 0.4, -len * 0.46, 0);
  ctx.quadraticCurveTo(-len * 0.44, h * 0.4, -len * 0.1, h * 0.82);
  ctx.quadraticCurveTo(len * 0.28, h, len * 0.5, 0);
  ctx.fill();
  // dorsal + pectoral fins
  ctx.fillStyle = sp.fin;
  ctx.beginPath();
  ctx.moveTo(len * 0.12, -h * 0.78);
  ctx.quadraticCurveTo(-len * 0.05, -h * 1.18, -len * 0.3, -h * 0.6);
  ctx.quadraticCurveTo(-len * 0.05, -h * 0.62, len * 0.12, -h * 0.78);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(len * 0.08, h * 0.42, len * 0.13, h * 0.34, 0.7, 0, Math.PI * 2);
  ctx.fill();
  // spots / koi patches / perch bars
  ctx.fillStyle = sp.spots;
  if (sp.id === 'perch' || sp.id === 'pike') {
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.translate(len * (0.22 - i * 0.17), 0);
      ctx.rotate(0.25);
      ctx.globalAlpha = alpha * 0.55;
      ctx.fillRect(-len * 0.028, -h * 0.8, len * 0.056, h * 1.6);
      ctx.restore();
    }
  } else {
    const dots = [[0.18, -0.3], [0.02, 0.18], [-0.16, -0.22], [-0.3, 0.25], [0.3, 0.3], [-0.05, -0.5]];
    for (const [dx, dy] of dots) {
      ctx.beginPath();
      ctx.ellipse(dx * len, dy * h, len * (sp.id === 'koi' ? 0.058 : 0.03), h * 0.2, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // gill + eye + mouth; mudwhisker gets whiskers
  ctx.strokeStyle = 'rgba(30,30,40,.35)';
  ctx.lineWidth = Math.max(1, len * 0.012);
  ctx.beginPath();
  ctx.arc(len * 0.3, 0, h * 0.72, -1.1, 1.1);
  ctx.stroke();
  if (sp.id === 'cat') {
    ctx.strokeStyle = sp.belly;
    ctx.lineWidth = Math.max(1, len * 0.014);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(len * 0.46, s * h * 0.2);
      ctx.quadraticCurveTo(len * 0.66, s * h * 0.5, len * 0.8, s * h * 0.35);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#17202e';
  ctx.beginPath(); ctx.arc(len * 0.36, -h * 0.28, Math.max(1.6, len * 0.032), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(len * 0.375, -h * 0.36, Math.max(0.7, len * 0.012), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(30,30,40,.5)';
  ctx.beginPath(); ctx.arc(len * 0.47, h * 0.08, len * 0.045, 0.4, 2.2); ctx.stroke();
  ctx.restore();
}
