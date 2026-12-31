import {
  BridgeEventMessage,
  BridgeResponseMessage,
} from '@project/miniapp-sdk';

/**
 * Generates the bootstrap JavaScript injected into the Mini App WebView
 * (and sandboxed web iframe) before any page script runs.
 *
 * Exposes an immutable `window.MiniAppBridge` API for request/response RPCs
 * (`invoke`) and host -> guest push event subscriptions (`on` / `off`).
 */
export function buildMiniAppBridgeScript(opts?: {
  timeoutMs?: number;
}): string {
  const timeoutMs = opts?.timeoutMs ?? 30_000;

  return `
(function () {
  if (window.MiniAppBridge) {
    return;
  }

  // Web iframe shim: forward ReactNativeWebView.postMessage to window.parent
  if (
    (!window.ReactNativeWebView ||
      typeof window.ReactNativeWebView.postMessage !== 'function') &&
    window.parent &&
    window.parent !== window
  ) {
    window.ReactNativeWebView = {
      postMessage: function (data) {
        window.parent.postMessage(data, '*');
      },
    };
  }

  var pending = new Map();
  var listeners = new Map();
  var defaultTimeoutMs = ${timeoutMs};

  function generateRequestId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return 'req_' + Date.now() + '_' + Math.random().toString(36).slice(2, 11);
  }

  function receiveResponse(msg) {
    if (!msg || typeof msg.requestId !== 'string') {
      return;
    }
    var entry = pending.get(msg.requestId);
    if (!entry) {
      return;
    }
    clearTimeout(entry.timer);
    pending.delete(msg.requestId);

    if (msg.ok) {
      entry.resolve(msg.data);
    } else {
      var err = new Error(
        (msg.error && msg.error.message) || 'MiniApp bridge call failed'
      );
      err.code = (msg.error && msg.error.code) || 'BRIDGE_ERROR';
      entry.reject(err);
    }
  }

  function receiveEvent(evt) {
    if (!evt || typeof evt.event !== 'string') {
      return;
    }
    var set = listeners.get(evt.event);
    if (!set) {
      return;
    }
    set.forEach(function (fn) {
      try {
        fn(evt.data);
      } catch (e) {
        console.error('[MiniAppBridge] listener error:', e);
      }
    });
  }

  function on(event, handler) {
    if (typeof handler !== 'function') {
      return function () {};
    }
    var set = listeners.get(event);
    if (!set) {
      set = new Set();
      listeners.set(event, set);
    }
    set.add(handler);
    return function unsubscribe() {
      set.delete(handler);
    };
  }

  function off(event, handler) {
    var set = listeners.get(event);
    if (set) {
      set.delete(handler);
    }
  }
  function invoke(topic, payload) {
    return new Promise(function (resolve, reject) {
      if (
        !window.ReactNativeWebView ||
        typeof window.ReactNativeWebView.postMessage !== 'function'
      ) {
        var hostErr = new Error('MiniApp host bridge is unavailable');
        hostErr.code = 'BRIDGE_UNAVAILABLE';
        reject(hostErr);
        return;
      }

      var requestId = generateRequestId();
      var timer = setTimeout(function () {
        if (pending.has(requestId)) {
          pending.delete(requestId);
          var timeoutErr = new Error('MiniApp bridge request timed out: ' + topic);
          timeoutErr.code = 'BRIDGE_TIMEOUT';
          reject(timeoutErr);
        }
      }, defaultTimeoutMs);

      pending.set(requestId, { resolve: resolve, reject: reject, timer: timer });

      try {
        window.ReactNativeWebView.postMessage(
          JSON.stringify({
            requestId: requestId,
            topic: topic,
            payload: payload,
          })
        );
      } catch (postErr) {
        clearTimeout(timer);
        pending.delete(requestId);
        reject(postErr);
      }
    });
  }

  Object.defineProperty(window, '__miniAppBridgeReceive', {
    value: receiveResponse,
    writable: false,
    configurable: false,
    enumerable: false,
  });

  Object.defineProperty(window, '__miniAppBridgeEvent', {
    value: receiveEvent,
    writable: false,
    configurable: false,
    enumerable: false,
  });

  var bridge = Object.freeze({
    invoke: invoke,
    on: on,
    off: off,
    wasm: Object.freeze({
      addMinorUnits: function (a, b) {
        return invoke('superapp:wasm', { fn: 'addMinorUnits', a: a, b: b });
      },
      subMinorUnits: function (a, b) {
        return invoke('superapp:wasm', { fn: 'subMinorUnits', a: a, b: b });
      },
      compareMinorUnits: function (a, b) {
        return invoke('superapp:wasm', { fn: 'compareMinorUnits', a: a, b: b });
      },
      formatMinorUnits: function (minorStr, decimals, symbol) {
        return invoke('superapp:wasm', {
          fn: 'formatMinorUnits',
          minorStr: minorStr,
          decimals: decimals,
          symbol: symbol,
        });
      },
      parseMajorToMinor: function (majorStr, decimals) {
        return invoke('superapp:wasm', {
          fn: 'parseMajorToMinor',
          majorStr: majorStr,
          decimals: decimals,
        });
      },
      splitMinorEqual: function (totalMinor, count) {
        return invoke('superapp:wasm', {
          fn: 'splitMinorEqual',
          totalMinor: totalMinor,
          count: count,
        });
      },
      sha256Hex: function (data, encoding) {
        return invoke('superapp:wasm', {
          fn: 'sha256Hex',
          data: data,
          encoding: encoding || 'utf8',
        });
      },
      crc32Hex: function (data, encoding) {
        return invoke('superapp:wasm', {
          fn: 'crc32Hex',
          data: data,
          encoding: encoding || 'utf8',
        });
      },
      fnv1a64Hex: function (data, encoding) {
        return invoke('superapp:wasm', {
          fn: 'fnv1a64Hex',
          data: data,
          encoding: encoding || 'utf8',
        });
      },
      seededIntRange: function (seed, index, min, max) {
        return invoke('superapp:wasm', {
          fn: 'seededIntRange',
          seed: seed,
          index: index,
          min: min,
          max: max,
        });
      },
      deterministicShuffleIndices: function (seed, length) {
        return invoke('superapp:wasm', {
          fn: 'deterministicShuffleIndices',
          seed: seed,
          length: length,
        });
      },
      countCodePoints: function (text) {
        return invoke('superapp:wasm', { fn: 'countCodePoints', text: text });
      },
      extractHashtags: function (text) {
        return invoke('superapp:wasm', { fn: 'extractHashtags', text: text });
      },
      normalizeSlug: function (input, maxLen) {
        return invoke('superapp:wasm', {
          fn: 'normalizeSlug',
          input: input,
          maxLen: maxLen,
        });
      },
    }),
    getContext: function () {
      return invoke('superapp:getContext');
    },
    requestPayment: function (payload) {
      return invoke('superapp:requestPayment', payload);
    },
    shareToFeed: function (payload) {
      return invoke('superapp:shareToFeed', payload);
    },
    createDataRoom: function (payload) {
      return invoke('superapp:createDataRoom', payload);
    },
    joinDataRoom: function (payload) {
      return invoke('superapp:joinDataRoom', payload);
    },
    listDataRooms: function (payload) {
      return invoke('superapp:listDataRooms', payload);
    },
    sendData: function (payload) {
      return invoke('superapp:sendData', payload);
    },
    leaveDataRoom: function (payload) {
      return invoke('superapp:leaveDataRoom', payload);
    },
    close: function () {
      return invoke('superapp:close');
    },
  });

  Object.defineProperty(window, 'MiniAppBridge', {
    value: bridge,
    writable: false,
    configurable: false,
    enumerable: true,
  });

  // Web iframe host -> guest listener for RPC responses & push events
  window.addEventListener('message', function (e) {
    var msg = e && e.data;
    if (!msg || typeof msg !== 'object') {
      return;
    }
    if (typeof msg.requestId === 'string') {
      receiveResponse(msg);
    } else if (typeof msg.event === 'string') {
      receiveEvent(msg);
    }
  });

  window.dispatchEvent(new Event('miniapp:bridge-ready'));
})();
true;
`;
}

/**
 * Formats a host -> guest JavaScript snippet to deliver a typed
 * `BridgeResponseMessage` into `window.__miniAppBridgeReceive`.
 */
export function serializeBridgeResponseScript(
  response: BridgeResponseMessage,
): string {
  const serialized = JSON.stringify(response).replace(/</g, '\\u003c');
  return `window.__miniAppBridgeReceive && window.__miniAppBridgeReceive(${serialized}); true;`;
}

/**
 * Formats a host -> guest JavaScript snippet to deliver a push
 * `BridgeEventMessage` (e.g. `comm:dataReceived`) into `window.__miniAppBridgeEvent`.
 */
export function serializeBridgeEventScript(
  event: BridgeEventMessage,
): string {
  const serialized = JSON.stringify(event).replace(/</g, '\\u003c');
  return `window.__miniAppBridgeEvent && window.__miniAppBridgeEvent(${serialized}); true;`;
}
