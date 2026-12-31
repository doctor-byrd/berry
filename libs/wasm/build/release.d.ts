declare namespace __AdaptedExports {
  /** Exported memory */
  export const memory: WebAssembly.Memory;
  /**
   * assembly/math/add
   * @param a `f64`
   * @param b `f64`
   * @returns `f64`
   */
  export function add(a: number, b: number): number;
  /**
   * assembly/ledger/compareMinorUnits
   * @param a `~lib/string/String`
   * @param b `~lib/string/String`
   * @returns `i32`
   */
  export function compareMinorUnits(a: string, b: string): number;
  /**
   * assembly/ledger/addMinorUnits
   * @param a `~lib/string/String`
   * @param b `~lib/string/String`
   * @returns `~lib/string/String`
   */
  export function addMinorUnits(a: string, b: string): string;
  /**
   * assembly/ledger/subMinorUnits
   * @param a `~lib/string/String`
   * @param b `~lib/string/String`
   * @returns `~lib/string/String`
   */
  export function subMinorUnits(a: string, b: string): string;
  /**
   * assembly/ledger/formatMinorUnits
   * @param minorStr `~lib/string/String`
   * @param decimals `i32`
   * @param symbol `~lib/string/String`
   * @returns `~lib/string/String`
   */
  export function formatMinorUnits(minorStr: string, decimals: number, symbol?: string): string;
  /**
   * assembly/ledger/parseMajorToMinor
   * @param majorStr `~lib/string/String`
   * @param decimals `i32`
   * @returns `~lib/string/String`
   */
  export function parseMajorToMinor(majorStr: string, decimals: number): string;
  /**
   * assembly/ledger/splitMinorEqual
   * @param totalMinor `~lib/string/String`
   * @param count `i32`
   * @returns `~lib/string/String`
   */
  export function splitMinorEqual(totalMinor: string, count: number): string;
  /**
   * assembly/codex/crc32
   * @param data `~lib/typedarray/Uint8Array`
   * @returns `u32`
   */
  export function crc32(data: Uint8Array): number;
  /**
   * assembly/codex/crc32Hex
   * @param data `~lib/typedarray/Uint8Array`
   * @returns `~lib/string/String`
   */
  export function crc32Hex(data: Uint8Array): string;
  /**
   * assembly/codex/fnv1a64Hex
   * @param data `~lib/typedarray/Uint8Array`
   * @returns `~lib/string/String`
   */
  export function fnv1a64Hex(data: Uint8Array): string;
  /**
   * assembly/codex/sha256Hex
   * @param data `~lib/typedarray/Uint8Array`
   * @returns `~lib/string/String`
   */
  export function sha256Hex(data: Uint8Array): string;
  /**
   * assembly/codex/rleCompress
   * @param data `~lib/typedarray/Uint8Array`
   * @returns `~lib/typedarray/Uint8Array`
   */
  export function rleCompress(data: Uint8Array): Uint8Array;
  /**
   * assembly/codex/rleDecompress
   * @param encoded `~lib/typedarray/Uint8Array`
   * @returns `~lib/typedarray/Uint8Array`
   */
  export function rleDecompress(encoded: Uint8Array): Uint8Array;
  /**
   * assembly/prng/seededFloatSequence
   * @param seedStr `~lib/string/String`
   * @param count `i32`
   * @returns `~lib/typedarray/Float64Array`
   */
  export function seededFloatSequence(seedStr: string, count: number): Float64Array;
  /**
   * assembly/prng/seededIntRange
   * @param seedStr `~lib/string/String`
   * @param index `i32`
   * @param min `i32`
   * @param max `i32`
   * @returns `i32`
   */
  export function seededIntRange(seedStr: string, index: number, min: number, max: number): number;
  /**
   * assembly/prng/deterministicShuffleIndices
   * @param seedStr `~lib/string/String`
   * @param length `i32`
   * @returns `~lib/typedarray/Int32Array`
   */
  export function deterministicShuffleIndices(seedStr: string, length: number): Int32Array;
  /**
   * assembly/text/countCodePoints
   * @param text `~lib/string/String`
   * @returns `i32`
   */
  export function countCodePoints(text: string): number;
  /**
   * assembly/text/extractHashtagsJson
   * @param text `~lib/string/String`
   * @returns `~lib/string/String`
   */
  export function extractHashtagsJson(text: string): string;
  /**
   * assembly/text/normalizeSlug
   * @param input `~lib/string/String`
   * @param maxLen `i32`
   * @returns `~lib/string/String`
   */
  export function normalizeSlug(input: string, maxLen?: number): string;
}
/** Instantiates the compiled WebAssembly module with the given imports. */
export declare function instantiate(module: WebAssembly.Module, imports: {
  env: unknown,
}): Promise<typeof __AdaptedExports>;
