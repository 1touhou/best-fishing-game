// Seeded randomness so a day can be replayed from ?seed= and screenshots
// can stage the exact same lake every time.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function seedFromLocation() {
  const q = new URLSearchParams(location.search);
  const raw = q.get('seed');
  if (raw !== null && raw !== '') {
    let h = 2166136261;
    for (const ch of raw) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  return (Math.random() * 4294967296) >>> 0;
}
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export function mixColor(c1, c2, t) {
  return [0, 1, 2].map(i => Math.round(lerp(c1[i], c2[i], t)));
}
export const css = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
