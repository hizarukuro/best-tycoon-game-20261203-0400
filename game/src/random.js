// random.js — a small seeded random number generator (mulberry32). One job: make every run
// of Saltwind Pier reproducible from its seed, so a staged screenshot is the same scene
// every time it is taken and no run depends on the clock.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A number in [min, max) drawn from the seeded stream.
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

// A whole number in [min, max] drawn from the seeded stream.
export function intRange(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}
