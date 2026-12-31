import React, { useState } from 'react';
import { add } from "@project/wasm";

export interface WasmTestProps {
    initialA?: number;
    initialB?: number;
}

export function WasmTest({ initialA = 10, initialB = 32 }: WasmTestProps) {
    const [a, setA] = useState<number>(initialA);
    const [b, setB] = useState<number>(initialB);

    // Executes a compiled AssemblyScript function natively in WebAssembly
    const sum = add(a, b);

    return (
        <div className="max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-4 text-lg font-semibold text-slate-800">
                AssemblyScript Test
            </h2>

            <div className="flex items-center gap-3">
                <input
                    type="number"
                    value={a}
                    onChange={(e) => setA(Number(e.target.value) || 0)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-center font-mono text-slate-900 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                <span className="text-xl font-medium text-slate-400">+</span>
                <input
                    type="number"
                    value={b}
                    onChange={(e) => setB(Number(e.target.value) || 0)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-center font-mono text-slate-900 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
            </div>

            <div className="mt-5 flex items-center justify-between rounded-lg bg-slate-50 px-4 py-3 text-sm font-medium text-slate-600">
                <span>Wasm Result:</span>
                <span className="font-mono text-lg font-bold text-indigo-600">
                    {sum}
                </span>
            </div>
        </div>
    );
}
