// A small seeded random number generator. The same seed deals the same system, which is what
// makes the screenshot scenes repeatable and the practice runs fair.
export function createRandom(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (state + 0x6d2b79f5) | 0;
    let mix = Math.imul(state ^ (state >>> 15), 1 | state);
    mix = (mix + Math.imul(mix ^ (mix >>> 7), 61 | mix)) ^ mix;
    return ((mix ^ (mix >>> 14)) >>> 0) / 4294967296;
  };
}

/** A value in [min, max) from a random source. */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** One element of an array, picked uniformly. */
export function pick(random, items) {
  return items[Math.floor(random() * items.length)];
}
