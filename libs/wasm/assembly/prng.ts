/**
 * Hashes an arbitrary seed string into a 64-bit integer using FNV-1a.
 */
function hashSeed64(seed: string): u64 {
  let hash: u64 = 0xcbf29ce484222325;
  const prime: u64 = 0x100000001b3;
  for (let i = 0; i < seed.length; i++) {
    const code = <u64>seed.charCodeAt(i);
    hash ^= code & 0xff;
    hash *= prime;
    hash ^= (code >>> 8) & 0xff;
    hash *= prime;
  }
  return hash;
}

/**
 * SplitMix64 step used to expand a 64-bit seed into 128-bit Xoshiro128** state.
 */
function splitMix64Next(state: u64): u64 {
  let z = state + 0x9e3779b97f4a7c15;
  z = (z ^ (z >>> 30)) * 0xbf58476d1ce4e5b9;
  z = (z ^ (z >>> 27)) * 0x94d049bb133111eb;
  return z ^ (z >>> 31);
}

function rotl32(x: u32, k: i32): u32 {
  return (x << k) | (x >>> (32 - k));
}

class Xoshiro128StarStar {
  private s0: u32;
  private s1: u32;
  private s2: u32;
  private s3: u32;

  constructor(seedStr: string) {
    let sm = hashSeed64(seedStr);
    sm = splitMix64Next(sm);
    this.s0 = <u32>(sm & 0xffffffff);
    this.s1 = <u32>(sm >>> 32);

    sm = splitMix64Next(sm);
    this.s2 = <u32>(sm & 0xffffffff);
    this.s3 = <u32>(sm >>> 32);

    // Ensure state is never all-zero
    if ((this.s0 | this.s1 | this.s2 | this.s3) == 0) {
      this.s0 = 0x12345678;
      this.s1 = 0x9abcdef0;
      this.s2 = 0x0fedcba9;
      this.s3 = 0x87654321;
    }
  }

  nextU32(): u32 {
    const result = rotl32(this.s1 * 5, 7) * 9;
    const t = this.s1 << 9;

    this.s2 ^= this.s0;
    this.s3 ^= this.s1;
    this.s1 ^= this.s2;
    this.s0 ^= this.s3;

    this.s2 ^= t;
    this.s3 = rotl32(this.s3, 11);

    return result;
  }

  /**
   * Unbiased bounded integer in [0, bound) using Lemire's method.
   */
  nextBounded(bound: u32): u32 {
    if (bound <= 1) return 0;
    let x = this.nextU32();
    let m: u64 = <u64>x * <u64>bound;
    let l: u32 = <u32>m;
    if (l < bound) {
      const t: u32 = (<u32>-bound) % bound;
      while (l < t) {
        x = this.nextU32();
        m = <u64>x * <u64>bound;
        l = <u32>m;
      }
    }
    return <u32>(m >>> 32);
  }

  nextFloat64(): f64 {
    // 53-bit precision float in [0, 1)
    const hi: u64 = <u64>(this.nextU32() >>> 5);
    const lo: u64 = <u64>(this.nextU32() >>> 6);
    return <f64>((hi << 26) | lo) / 9007199254740992.0;
  }
}

/**
 * Generates `count` deterministic floats in [0, 1) from `seedStr`.
 */
export function seededFloatSequence(seedStr: string, count: i32): Float64Array {
  if (count <= 0) return new Float64Array(0);
  const rng = new Xoshiro128StarStar(seedStr);
  const out = new Float64Array(count);
  for (let i = 0; i < count; i++) {
    unchecked((out[i] = rng.nextFloat64()));
  }
  return out;
}

/**
 * Deterministically picks an integer in [min, max] (inclusive) for a given step `index`.
 */
export function seededIntRange(seedStr: string, index: i32, min: i32, max: i32): i32 {
  if (max <= min) return min;
  const rng = new Xoshiro128StarStar(`${seedStr}:${index}`);
  const span: u32 = <u32>(max - min + 1);
  return min + <i32>rng.nextBounded(span);
}

/**
 * Returns a Fisher-Yates shuffled Int32Array of indices [0 .. length - 1].
 * Every peer passing the same `seedStr` and `length` gets the exact same permutation.
 */
export function deterministicShuffleIndices(seedStr: string, length: i32): Int32Array {
  if (length <= 0) return new Int32Array(0);

  const arr = new Int32Array(length);
  for (let i = 0; i < length; i++) {
    unchecked((arr[i] = i));
  }

  const rng = new Xoshiro128StarStar(seedStr);
  for (let i = length - 1; i > 0; i--) {
    const j = <i32>rng.nextBounded(<u32>(i + 1));
    const tmp = unchecked(arr[i]);
    unchecked((arr[i] = unchecked(arr[j])));
    unchecked((arr[j] = tmp));
  }

  return arr;
}
