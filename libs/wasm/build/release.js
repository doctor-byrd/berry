async function instantiate(module, imports = {}) {
  const adaptedImports = {
    env: Object.setPrototypeOf({
      abort(message, fileName, lineNumber, columnNumber) {
        // ~lib/builtins/abort(~lib/string/String | null?, ~lib/string/String | null?, u32?, u32?) => void
        message = __liftString(message >>> 0);
        fileName = __liftString(fileName >>> 0);
        lineNumber = lineNumber >>> 0;
        columnNumber = columnNumber >>> 0;
        (() => {
          // @external.js
          throw Error(`${message} in ${fileName}:${lineNumber}:${columnNumber}`);
        })();
      },
    }, Object.assign(Object.create(globalThis), imports.env || {})),
  };
  const { exports } = await WebAssembly.instantiate(module, adaptedImports);
  const memory = exports.memory || imports.env.memory;
  const adaptedExports = Object.setPrototypeOf({
    compareMinorUnits(a, b) {
      // assembly/ledger/compareMinorUnits(~lib/string/String, ~lib/string/String) => i32
      a = __retain(__lowerString(a) || __notnull());
      b = __lowerString(b) || __notnull();
      try {
        return exports.compareMinorUnits(a, b);
      } finally {
        __release(a);
      }
    },
    addMinorUnits(a, b) {
      // assembly/ledger/addMinorUnits(~lib/string/String, ~lib/string/String) => ~lib/string/String
      a = __retain(__lowerString(a) || __notnull());
      b = __lowerString(b) || __notnull();
      try {
        return __liftString(exports.addMinorUnits(a, b) >>> 0);
      } finally {
        __release(a);
      }
    },
    subMinorUnits(a, b) {
      // assembly/ledger/subMinorUnits(~lib/string/String, ~lib/string/String) => ~lib/string/String
      a = __retain(__lowerString(a) || __notnull());
      b = __lowerString(b) || __notnull();
      try {
        return __liftString(exports.subMinorUnits(a, b) >>> 0);
      } finally {
        __release(a);
      }
    },
    formatMinorUnits(minorStr, decimals, symbol) {
      // assembly/ledger/formatMinorUnits(~lib/string/String, i32, ~lib/string/String?) => ~lib/string/String
      minorStr = __retain(__lowerString(minorStr) || __notnull());
      symbol = __lowerString(symbol) || __notnull();
      try {
        exports.__setArgumentsLength(arguments.length);
        return __liftString(exports.formatMinorUnits(minorStr, decimals, symbol) >>> 0);
      } finally {
        __release(minorStr);
      }
    },
    parseMajorToMinor(majorStr, decimals) {
      // assembly/ledger/parseMajorToMinor(~lib/string/String, i32) => ~lib/string/String
      majorStr = __lowerString(majorStr) || __notnull();
      return __liftString(exports.parseMajorToMinor(majorStr, decimals) >>> 0);
    },
    splitMinorEqual(totalMinor, count) {
      // assembly/ledger/splitMinorEqual(~lib/string/String, i32) => ~lib/string/String
      totalMinor = __lowerString(totalMinor) || __notnull();
      return __liftString(exports.splitMinorEqual(totalMinor, count) >>> 0);
    },
  }, exports);
  function __liftString(pointer) {
    if (!pointer) return null;
    const
      end = pointer + new Uint32Array(memory.buffer)[pointer - 4 >>> 2] >>> 1,
      memoryU16 = new Uint16Array(memory.buffer);
    let
      start = pointer >>> 1,
      string = "";
    while (end - start > 1024) string += String.fromCharCode(...memoryU16.subarray(start, start += 1024));
    return string + String.fromCharCode(...memoryU16.subarray(start, end));
  }
  function __lowerString(value) {
    if (value == null) return 0;
    const
      length = value.length,
      pointer = exports.__new(length << 1, 2) >>> 0,
      memoryU16 = new Uint16Array(memory.buffer);
    for (let i = 0; i < length; ++i) memoryU16[(pointer >>> 1) + i] = value.charCodeAt(i);
    return pointer;
  }
  const refcounts = new Map();
  function __retain(pointer) {
    if (pointer) {
      const refcount = refcounts.get(pointer);
      if (refcount) refcounts.set(pointer, refcount + 1);
      else refcounts.set(exports.__pin(pointer), 1);
    }
    return pointer;
  }
  function __release(pointer) {
    if (pointer) {
      const refcount = refcounts.get(pointer);
      if (refcount === 1) exports.__unpin(pointer), refcounts.delete(pointer);
      else if (refcount) refcounts.set(pointer, refcount - 1);
      else throw Error(`invalid refcount '${refcount}' for reference '${pointer}'`);
    }
  }
  function __notnull() {
    throw TypeError("value must not be null");
  }
  return adaptedExports;
}
export const {
  memory,
  add,
  compareMinorUnits,
  addMinorUnits,
  subMinorUnits,
  formatMinorUnits,
  parseMajorToMinor,
  splitMinorEqual,
} = await (async url => instantiate(
  await (async () => {
    const isNodeOrBun = typeof process != "undefined" && process.versions != null && (process.versions.node != null || process.versions.bun != null);
    if (isNodeOrBun) { return globalThis.WebAssembly.compile(await (await import("node:fs/promises")).readFile(url)); }
    else { return await globalThis.WebAssembly.compileStreaming(globalThis.fetch(url)); }
  })(), {
  }
))(new URL("release.wasm", import.meta.url));
