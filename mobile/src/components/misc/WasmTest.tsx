import React, { useEffect, useState } from 'react';
import { getWasm, initWasm } from '@project/wasm';

export interface WasmTestProps {
    initialA?: string;
    initialB?: string;
    initialDecimals?: number;
    initialSymbol?: string;
    initialSplitCount?: number;
}

export function WasmTest({
    initialA = '10000000000000000000000000',
    initialB = '32',
    initialDecimals = 18,
    initialSymbol = 'ETH',
    initialSplitCount = 3,
}: WasmTestProps) {
    const [wasmReady, setWasmReady] = useState(false);
    const [wasmError, setWasmError] = useState<string | null>(null);

    const [a, setA] = useState<string>(initialA);
    const [b, setB] = useState<string>(initialB);
    const [decimals, setDecimals] = useState<number>(initialDecimals);
    const [symbol, setSymbol] = useState<string>(initialSymbol);
    const [splitCount, setSplitCount] = useState<number>(initialSplitCount);

    useEffect(() => {
        let mounted = true;
        initWasm()
            .then(() => {
                if (mounted) setWasmReady(true);
            })
            .catch((err) => {
                if (mounted) {
                    setWasmError(
                        err instanceof Error ? err.message : String(err),
                    );
                }
            });
        return () => {
            mounted = false;
        };
    }, []);

    let rawSum = 'Loading Wasm...';
    let formattedSum = 'Loading Wasm...';
    let splits: string[] = [];

    if (wasmError) {
        rawSum = `Error: ${wasmError}`;
        formattedSum = 'Failed to initialize';
    } else if (wasmReady) {
        const wasm = getWasm();
        rawSum = wasm.addMinorUnits(a.trim() || '0', b.trim() || '0');
        const isValid = rawSum !== 'NaN';
        formattedSum = isValid
            ? wasm.formatMinorUnits(rawSum, decimals, symbol)
            : 'Invalid digits';
        splits = isValid
            ? JSON.parse(wasm.splitMinorEqual(rawSum, Math.max(1, splitCount)))
            : [];
    }

    return (
        <div className="max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-slate-800">
                    AssemblyScript Ledger Test
                </h2>
                <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 font-mono text-xs font-medium text-indigo-600">
                    @project/wasm
                </span>
            </div>

            {/* Minor-unit inputs (strings to preserve arbitrary precision) */}
            <div className="space-y-3">
                <div>
                    <label className="mb-1 block text-xs font-medium text-slate-500">
                        Amount A (minor units)
                    </label>
                    <input
                        type="text"
                        inputMode="numeric"
                        value={a}
                        onChange={(e) => setA(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                </div>

                <div className="text-center font-mono text-sm font-semibold text-slate-400">
                    +
                </div>

                <div>
                    <label className="mb-1 block text-xs font-medium text-slate-500">
                        Amount B (minor units)
                    </label>
                    <input
                        type="text"
                        inputMode="numeric"
                        value={b}
                        onChange={(e) => setB(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                </div>
            </div>

            {/* Formatting & Split Controls */}
            <div className="mt-4 grid grid-cols-3 gap-3">
                <div>
                    <label className="mb-1 block text-xs font-medium text-slate-500">
                        Decimals
                    </label>
                    <input
                        type="number"
                        min={0}
                        max={30}
                        value={decimals}
                        onChange={(e) => setDecimals(Number(e.target.value) || 0)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                </div>
                <div>
                    <label className="mb-1 block text-xs font-medium text-slate-500">
                        Symbol
                    </label>
                    <input
                        type="text"
                        value={symbol}
                        onChange={(e) => setSymbol(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                </div>
                <div>
                    <label className="mb-1 block text-xs font-medium text-slate-500">
                        Split Ways
                    </label>
                    <input
                        type="number"
                        min={1}
                        max={20}
                        value={splitCount}
                        onChange={(e) =>
                            setSplitCount(Math.max(1, Number(e.target.value) || 1))
                        }
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                </div>
            </div>

            {/* Results */}
            <div className="mt-5 space-y-2.5 rounded-lg bg-slate-50 p-4 text-sm">
                <div>
                    <div className="text-xs font-medium text-slate-500">
                        Exact Minor-Unit Sum (`addMinorUnits`)
                    </div>
                    <div className="mt-0.5 break-all font-mono text-sm font-bold text-indigo-600">
                        {rawSum}
                    </div>
                </div>

                <div className="border-t border-slate-200/80 pt-2.5">
                    <div className="text-xs font-medium text-slate-500">
                        Formatted Display (`formatMinorUnits`)
                    </div>
                    <div className="mt-0.5 break-all font-mono text-sm font-semibold text-slate-800">
                        {formattedSum}
                    </div>
                </div>

                {splits.length > 0 && (
                    <div className="border-t border-slate-200/80 pt-2.5">
                        <div className="text-xs font-medium text-slate-500">
                            Deterministic {splitCount}-Way Split (`splitMinorEqual`)
                        </div>
                        <ul className="mt-1 space-y-1 font-mono text-xs text-slate-700">
                            {splits.map((share, idx) => (
                                <li
                                    key={idx}
                                    className="flex justify-between rounded bg-white px-2.5 py-1 border border-slate-200/60"
                                >
                                    <span className="text-slate-400">#{idx + 1}</span>
                                    <span className="break-all font-medium">{share}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>
        </div>
    );
}
