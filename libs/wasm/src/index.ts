import { instantiate } from '../build/release.js';
import { wasmBase64 } from '../build/release.wasm.js';
import type * as WasmExports from '../build/release';

type Exports = Awaited<ReturnType<typeof instantiate>>;

let instancePromise: Promise<Exports> | null = null;
let cachedExports: Exports | null = null;

function decodeBase64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  if (typeof Buffer !== 'undefined') {
    const buf = Buffer.from(b64, 'base64');
    return new Uint8Array(buf);
  }
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

/**
 * Initializes (or returns the cached) WebAssembly instance.
 * Safe to call multiple times concurrently; shares a single instantiation promise.
 */
export async function initWasm(): Promise<Exports> {
  if (cachedExports) return cachedExports;
  if (!instancePromise) {
    instancePromise = (async () => {
      const bytes = decodeBase64ToBytes(wasmBase64);
      const compiled = await WebAssembly.compile(bytes);
      const exports = await instantiate(compiled, { env: {} });
      cachedExports = exports;
      return exports;
    })();
  }
  return instancePromise;
}

/**
 * Synchronous accessor (throws if `initWasm()` has not completed yet).
 */
export function getWasm(): Exports {
  if (!cachedExports) {
    throw new Error(
      '@project/wasm has not been initialized yet. Await initWasm() first.',
    );
  }
  return cachedExports;
}

// Re-export all AssemblyScript function types
export type { WasmExports };

// Convenience async wrappers (auto-initialize on first call)
export async function addMinorUnits(a: string, b: string): Promise<string> {
  return (await initWasm()).addMinorUnits(a, b);
}
export async function subMinorUnits(a: string, b: string): Promise<string> {
  return (await initWasm()).subMinorUnits(a, b);
}
export async function compareMinorUnits(a: string, b: string): Promise<number> {
  return (await initWasm()).compareMinorUnits(a, b);
}
export async function formatMinorUnits(
  minorStr: string,
  decimals: number,
  symbol?: string,
): Promise<string> {
  return (await initWasm()).formatMinorUnits(minorStr, decimals, symbol);
}
export async function parseMajorToMinor(
  majorStr: string,
  decimals: number,
): Promise<string> {
  return (await initWasm()).parseMajorToMinor(majorStr, decimals);
}
export async function splitMinorEqual(
  totalMinor: string,
  count: number,
): Promise<string> {
  return (await initWasm()).splitMinorEqual(totalMinor, count);
}
export async function sha256Hex(data: Uint8Array): Promise<string> {
  return (await initWasm()).sha256Hex(data);
}
export async function crc32Hex(data: Uint8Array): Promise<string> {
  return (await initWasm()).crc32Hex(data);
}
export async function fnv1a64Hex(data: Uint8Array): Promise<string> {
  return (await initWasm()).fnv1a64Hex(data);
}
export async function seededIntRange(
  seed: string,
  index: number,
  min: number,
  max: number,
): Promise<number> {
  return (await initWasm()).seededIntRange(seed, index, min, max);
}
export async function deterministicShuffleIndices(
  seed: string,
  length: number,
): Promise<Int32Array> {
  return (await initWasm()).deterministicShuffleIndices(seed, length);
}
export async function countCodePoints(text: string): Promise<number> {
  return (await initWasm()).countCodePoints(text);
}
export async function extractHashtagsJson(text: string): Promise<string> {
  return (await initWasm()).extractHashtagsJson(text);
}
export async function normalizeSlug(
  input: string,
  maxLen?: number,
): Promise<string> {
  return (await initWasm()).normalizeSlug(input, maxLen);
}
