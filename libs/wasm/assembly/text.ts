function isAsciiAlphaNum(c: i32): bool {
  return (c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122);
}

function isTagChar(c: i32): bool {
  return isAsciiAlphaNum(c) || c == 95; // '_'
}

/**
 * Counts Unicode code points (properly pairing UTF-16 high/low surrogates).
 */
export function countCodePoints(text: string): i32 {
  let count: i32 = 0;
  const len = text.length;

  for (let i = 0; i < len; i++) {
    const code = text.charCodeAt(i);
    // High surrogate (0xD800..0xDBFF) followed by low surrogate (0xDC00..0xDFFF)
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < len) {
      const next = text.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        i++;
      }
    }
    count++;
  }

  return count;
}

/**
 * Extracts unique, lowercased hashtags from post content as a JSON array string.
 * Only triggers on '#' at the start of text or preceded by whitespace/punctuation (not URLs).
 */
export function extractHashtagsJson(text: string): string {
  const seen = new Set<string>();
  const ordered = new Array<string>();
  const len = text.length;
  let i = 0;

  while (i < len) {
    const c = text.charCodeAt(i);
    const prevOk = i == 0 || !isTagChar(text.charCodeAt(i - 1));

    if (c == 35 /* '#' */ && prevOk) {
      let start = i + 1;
      let end = start;
      while (end < len && isTagChar(text.charCodeAt(end))) {
        end++;
      }

      if (end > start) {
        const tag = text.slice(start, end).toLowerCase();
        if (!seen.has(tag)) {
          seen.add(tag);
          ordered.push(tag);
        }
      }
      i = end;
    } else {
      i++;
    }
  }

  let json = '[';
  for (let k = 0; k < ordered.length; k++) {
    if (k > 0) json += ',';
    json += `"${unchecked(ordered[k])}"`;
  }
  json += ']';
  return json;
}

/**
 * Normalizes arbitrary text into a URL/storefront-safe lowercase kebab-case slug.
 */
export function normalizeSlug(input: string, maxLen: i32 = 64): string {
  let out = '';
  let lastWasDash = true;

  for (let i = 0; i < input.length; i++) {
    if (maxLen > 0 && out.length >= maxLen) break;

    let c = input.charCodeAt(i);
    // Skip apostrophes so "Jane's" -> "janes"
    if (c == 39 || c == 8217) continue;

    // Lowercase ASCII A-Z
    if (c >= 65 && c <= 90) {
      c += 32;
    }

    if ((c >= 97 && c <= 122) || (c >= 48 && c <= 57)) {
      out += String.fromCharCode(c);
      lastWasDash = false;
    } else if (!lastWasDash) {
      out += '-';
      lastWasDash = true;
    }
  }

  if (out.endsWith('-')) {
    out = out.slice(0, out.length - 1);
  }
  return out;
}
