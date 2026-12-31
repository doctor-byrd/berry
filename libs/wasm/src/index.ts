import { instantiate } from '../build/release.js';
import type * as WasmExports from '../build/release';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const wasmAsset = require('../build/release.wasm');

type Exports = Awaited<ReturnType<typeof instantiate>>;

let instancePromise: Promise<Exports> | null = null;
let cachedExports: Exports | null = null;

async function loadWasmBytes(): Promise<ArrayBuffer | WebAssembly.Module> {
  // 1. Node.js / NestJS / Jest environment
  const isNode =
    typeof process !== 'undefined' &&
    process.versions != null &&
    process.versions.node != null;

  if (isNode && typeof wasmAsset === 'string') {
    const fs = await import('node:fs/promises');
    const url = await import('node:url');
    const filePath = wasmAsset.startsWith('file://')
      ? url.fileURLToPath(wasmAsset)
      : wasmAsset;
    const buf = await fs.readFile(filePath);
    return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  }

  // 2. Metro (Expo Web / Native) & Vite: wasmAsset resolves to a URL string (or asset ID)
  const assetUrl =
    typeof wasmAsset === 'string'
      ? wasmAsset
      : typeof wasmAsset === 'object' && wasmAsset?.uri
        ? wasmAsset.uri
        : null;

  if (!assetUrl) {
    throw new Error(
      `Unable to resolve release.wasm asset URL (got ${typeof wasmAsset})`,
    );
  }

  const response = await fetch(assetUrl);
  if (!response.ok) {
    throw new Error(`Failed to fetch release.wasm: HTTP ${response.status}`);
  }
  return response.arrayBuffer();
}

/**
 * Initializes (or returns the cached) WebAssembly instance.
 * Safe to call multiple times concurrently; shares a single instantiation promise.
 */
export async function initWasm(): Promise<Exports> {
  if (cachedExports) return cachedExports;
  if (!instancePromise) {
    instancePromise = (async () => {
      const bytesOrModule = await loadWasmBytes();
      const compiled =
        bytesOrModule instanceof WebAssembly.Module
          ? bytesOrModule
          : await WebAssembly.compile(bytesOrModule);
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

// Convenience async wrappers (auto-initialize on first call—ideal for bridge-handler.ts!)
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
