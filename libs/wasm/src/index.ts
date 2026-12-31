import { instantiate } from '../build/release.js';
import type * as WasmExports from '../build/release';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const wasmAsset = require('../build/release.wasm');

type Exports = Awaited<ReturnType<typeof instantiate>>;

let instancePromise: Promise<Exports> | null = null;
let cachedExports: Exports | null = null;

function isNodeRuntime(): boolean {
  return (
    typeof process !== 'undefined' &&
    process.versions != null &&
    process.versions.node != null
  );
}

async function loadWasmBytes(): Promise<ArrayBuffer | WebAssembly.Module> {
  // 1. Node.js / NestJS / Jest environment
  if (isNodeRuntime()) {
    const fs = await import('node:fs/promises');
    const path = await import('node:path');
    const url = await import('node:url');

    // Try bundler asset path first if available, otherwise resolve relative to __dirname
    let filePath: string | null = null;
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const resolved = require('../build/release.wasm');
      if (typeof resolved === 'string') {
        filePath = resolved.startsWith('file://')
          ? url.fileURLToPath(resolved)
          : resolved;
      }
    } catch {
      // Standard Node/Jest without a .wasm asset loader throws SyntaxError on binary require
    }

    if (!filePath) {
      filePath = path.resolve(__dirname, '../build/release.wasm');
    }

    const buf = await fs.readFile(filePath);
    return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  }

  // 2. Metro (Expo Web / Native) & Vite: require resolves to an asset URL or module object
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const wasmAsset = require('../build/release.wasm');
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
