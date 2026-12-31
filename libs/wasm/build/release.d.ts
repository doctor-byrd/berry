/** Exported memory */
export declare const memory: WebAssembly.Memory;
/**
 * assembly/math/add
 * @param a `f64`
 * @param b `f64`
 * @returns `f64`
 */
export declare function add(a: number, b: number): number;
/**
 * assembly/ledger/compareMinorUnits
 * @param a `~lib/string/String`
 * @param b `~lib/string/String`
 * @returns `i32`
 */
export declare function compareMinorUnits(a: string, b: string): number;
/**
 * assembly/ledger/addMinorUnits
 * @param a `~lib/string/String`
 * @param b `~lib/string/String`
 * @returns `~lib/string/String`
 */
export declare function addMinorUnits(a: string, b: string): string;
/**
 * assembly/ledger/subMinorUnits
 * @param a `~lib/string/String`
 * @param b `~lib/string/String`
 * @returns `~lib/string/String`
 */
export declare function subMinorUnits(a: string, b: string): string;
/**
 * assembly/ledger/formatMinorUnits
 * @param minorStr `~lib/string/String`
 * @param decimals `i32`
 * @param symbol `~lib/string/String`
 * @returns `~lib/string/String`
 */
export declare function formatMinorUnits(minorStr: string, decimals: number, symbol?: string): string;
/**
 * assembly/ledger/parseMajorToMinor
 * @param majorStr `~lib/string/String`
 * @param decimals `i32`
 * @returns `~lib/string/String`
 */
export declare function parseMajorToMinor(majorStr: string, decimals: number): string;
/**
 * assembly/ledger/splitMinorEqual
 * @param totalMinor `~lib/string/String`
 * @param count `i32`
 * @returns `~lib/string/String`
 */
export declare function splitMinorEqual(totalMinor: string, count: number): string;
