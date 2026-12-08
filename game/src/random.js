// entry/game/src/random.js

/**
 * Seeded PRNG using the mulberry32 algorithm.
 * createRng(seed) → { next, range, pick }
 * No Math.random used anywhere.
 */

export function createRng(seed) {
  // Ensure seed is a 32-bit positive integer
  let state = seed >>> 0;
  if (state === 0) state = 1;

  /**
   * Returns a float in [0, 1) using mulberry32.
   */
  function next() {
    state += 0x6d2b79f5 | 0;
    let z = state;
    z = Math.imul(z ^ (z >>> 15), z | 1);
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    z = (z ^ (z >>> 14)) >>> 0;
    return z / 4294967296;
  }

  /**
   * Returns a float in [min, max).
   */
  function range(min, max) {
    return min + next() * (max - min);
  }

  /**
   * Returns a random element from an array.
   * Returns undefined for empty arrays.
   */
  function pick(array) {
    if (!array || array.length === 0) return undefined;
    const idx = Math.floor(next() * array.length);
    return array[idx];
  }

  return { next, range, pick };
}
