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
    crc32(data) {
      // assembly/codex/crc32(~lib/typedarray/Uint8Array) => u32
      data = __lowerTypedArray(Uint8Array, 6, 0, data) || __notnull();
      return exports.crc32(data) >>> 0;
    },
    crc32Hex(data) {
      // assembly/codex/crc32Hex(~lib/typedarray/Uint8Array) => ~lib/string/String
      data = __lowerTypedArray(Uint8Array, 6, 0, data) || __notnull();
      return __liftString(exports.crc32Hex(data) >>> 0);
    },
    fnv1a64Hex(data) {
      // assembly/codex/fnv1a64Hex(~lib/typedarray/Uint8Array) => ~lib/string/String
      data = __lowerTypedArray(Uint8Array, 6, 0, data) || __notnull();
      return __liftString(exports.fnv1a64Hex(data) >>> 0);
    },
    sha256Hex(data) {
      // assembly/codex/sha256Hex(~lib/typedarray/Uint8Array) => ~lib/string/String
      data = __lowerTypedArray(Uint8Array, 6, 0, data) || __notnull();
      return __liftString(exports.sha256Hex(data) >>> 0);
    },
    rleCompress(data) {
      // assembly/codex/rleCompress(~lib/typedarray/Uint8Array) => ~lib/typedarray/Uint8Array
      data = __lowerTypedArray(Uint8Array, 6, 0, data) || __notnull();
      return __liftTypedArray(Uint8Array, exports.rleCompress(data) >>> 0);
    },
    rleDecompress(encoded) {
      // assembly/codex/rleDecompress(~lib/typedarray/Uint8Array) => ~lib/typedarray/Uint8Array
      encoded = __lowerTypedArray(Uint8Array, 6, 0, encoded) || __notnull();
      return __liftTypedArray(Uint8Array, exports.rleDecompress(encoded) >>> 0);
    },
    seededFloatSequence(seedStr, count) {
      // assembly/prng/seededFloatSequence(~lib/string/String, i32) => ~lib/typedarray/Float64Array
      seedStr = __lowerString(seedStr) || __notnull();
      return __liftTypedArray(Float64Array, exports.seededFloatSequence(seedStr, count) >>> 0);
    },
    seededIntRange(seedStr, index, min, max) {
      // assembly/prng/seededIntRange(~lib/string/String, i32, i32, i32) => i32
      seedStr = __lowerString(seedStr) || __notnull();
      return exports.seededIntRange(seedStr, index, min, max);
    },
    deterministicShuffleIndices(seedStr, length) {
      // assembly/prng/deterministicShuffleIndices(~lib/string/String, i32) => ~lib/typedarray/Int32Array
      seedStr = __lowerString(seedStr) || __notnull();
      return __liftTypedArray(Int32Array, exports.deterministicShuffleIndices(seedStr, length) >>> 0);
    },
    countCodePoints(text) {
      // assembly/text/countCodePoints(~lib/string/String) => i32
      text = __lowerString(text) || __notnull();
      return exports.countCodePoints(text);
    },
    extractHashtagsJson(text) {
      // assembly/text/extractHashtagsJson(~lib/string/String) => ~lib/string/String
      text = __lowerString(text) || __notnull();
      return __liftString(exports.extractHashtagsJson(text) >>> 0);
    },
    normalizeSlug(input, maxLen) {
      // assembly/text/normalizeSlug(~lib/string/String, i32?) => ~lib/string/String
      input = __lowerString(input) || __notnull();
      exports.__setArgumentsLength(arguments.length);
      return __liftString(exports.normalizeSlug(input, maxLen) >>> 0);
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
  function __liftTypedArray(constructor, pointer) {
    if (!pointer) return null;
    return new constructor(
      memory.buffer,
      __getU32(pointer + 4),
      __dataview.getUint32(pointer + 8, true) / constructor.BYTES_PER_ELEMENT
    ).slice();
  }
  function __lowerTypedArray(constructor, id, align, values) {
    if (values == null) return 0;
    const
      length = values.length,
      buffer = exports.__pin(exports.__new(length << align, 1)) >>> 0,
      header = exports.__new(12, id) >>> 0;
    __setU32(header + 0, buffer);
    __dataview.setUint32(header + 4, buffer, true);
    __dataview.setUint32(header + 8, length << align, true);
    new constructor(memory.buffer, buffer, length).set(values);
    exports.__unpin(buffer);
    return header;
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
  let __dataview = new DataView(memory.buffer);
  function __setU32(pointer, value) {
    try {
      __dataview.setUint32(pointer, value, true);
    } catch {
      __dataview = new DataView(memory.buffer);
      __dataview.setUint32(pointer, value, true);
    }
  }
  function __getU32(pointer) {
    try {
      return __dataview.getUint32(pointer, true);
    } catch {
      __dataview = new DataView(memory.buffer);
      return __dataview.getUint32(pointer, true);
    }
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
  crc32,
  crc32Hex,
  fnv1a64Hex,
  sha256Hex,
  rleCompress,
  rleDecompress,
  seededFloatSequence,
  seededIntRange,
  deterministicShuffleIndices,
  countCodePoints,
  extractHashtagsJson,
  normalizeSlug,
} = await (async url => instantiate(
  await (async () => {
    const isNodeOrBun = typeof process != "undefined" && process.versions != null && (process.versions.node != null || process.versions.bun != null);
    if (isNodeOrBun) { return globalThis.WebAssembly.compile(await (await import("node:fs/promises")).readFile(url)); }
    else { return await globalThis.WebAssembly.compileStreaming(globalThis.fetch(url)); }
  })(), {
  }
))(new URL("release.wasm", import.meta.url));
