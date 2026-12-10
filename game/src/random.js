// random.js — one tiny seeded RNG (mulberry32) and the helpers the game uses.
// Same seed, same mountain: every run is reproducible from its seed.

export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Whole number in [0, n).
export function int(rng, n) {
  return Math.floor(rng() * n);
}

// One item from an array.
export function pick(rng, arr) {
  return arr[int(rng, arr.length)];
}

// A shuffled copy (Fisher-Yates), so seeded orders stay reproducible.
export function shuffled(rng, arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = int(rng, i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// A short seed from the clock for fresh runs; screenshots pass a fixed one.
export function freshSeed() {
  return (Date.now() % 90000) + 1;
}
