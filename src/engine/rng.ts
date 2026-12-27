export interface RngProvider {
  next(): number;
}

export const defaultRng: RngProvider = {
  next(): number {
    if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
      const buf = new Uint32Array(1);
      globalThis.crypto.getRandomValues(buf);
      return buf[0] / 4294967296;
    }
    return Math.random();
  },
};

export function createSeededRng(seed: number): RngProvider {
  let state = seed >>> 0 || 1;
  return {
    next(): number {
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
  };
}

export function rollDie(rng: RngProvider = defaultRng): number {
  return Math.floor(rng.next() * 6) + 1;
}

export function shuffleArray<T>(items: readonly T[], rng: RngProvider = defaultRng): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng.next() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
