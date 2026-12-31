/**
 * Strips leading zeros while preserving a single "0" if the value is zero.
 */
function normalizeDigits(raw: string): string {
  let i = 0;
  while (i < raw.length - 1 && raw.charCodeAt(i) == 48) {
    i++;
  }
  return raw.slice(i);
}

/**
 * Validates that a string contains only ASCII digits '0'-'9'.
 */
function isValidUnsignedInt(s: string): bool {
  if (s.length == 0) return false;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c < 48 || c > 57) return false;
  }
  return true;
}

/**
 * Compares two normalized unsigned integer strings.
 * Returns 1 if a > b, -1 if a < b, 0 if equal.
 */
export function compareMinorUnits(a: string, b: string): i32 {
  const na = normalizeDigits(a);
  const nb = normalizeDigits(b);
  if (na.length > nb.length) return 1;
  if (na.length < nb.length) return -1;
  for (let i = 0; i < na.length; i++) {
    const ca = na.charCodeAt(i);
    const cb = nb.charCodeAt(i);
    if (ca > cb) return 1;
    if (ca < cb) return -1;
  }
  return 0;
}

/**
 * Adds two non-negative integer minor-unit strings of arbitrary length.
 */
export function addMinorUnits(a: string, b: string): string {
  if (!isValidUnsignedInt(a) || !isValidUnsignedInt(b)) return 'NaN';

  let i = a.length - 1;
  let j = b.length - 1;
  let carry: i32 = 0;
  let out = '';

  while (i >= 0 || j >= 0 || carry > 0) {
    const da: i32 = i >= 0 ? a.charCodeAt(i) - 48 : 0;
    const db: i32 = j >= 0 ? b.charCodeAt(j) - 48 : 0;
    const sum = da + db + carry;
    carry = sum / 10;
    out = String.fromCharCode((sum % 10) + 48) + out;
    i--;
    j--;
  }

  return normalizeDigits(out);
}

/**
 * Subtracts b from a (a - b) for non-negative integer minor-unit strings.
 * Returns "-<diff>" if b > a.
 */
export function subMinorUnits(a: string, b: string): string {
  if (!isValidUnsignedInt(a) || !isValidUnsignedInt(b)) return 'NaN';

  const cmp = compareMinorUnits(a, b);
  if (cmp == 0) return '0';

  const negative = cmp < 0;
  const top = negative ? normalizeDigits(b) : normalizeDigits(a);
  const bot = negative ? normalizeDigits(a) : normalizeDigits(b);

  let i = top.length - 1;
  let j = bot.length - 1;
  let borrow: i32 = 0;
  let out = '';

  while (i >= 0) {
    let diff = top.charCodeAt(i) - 48 - borrow - (j >= 0 ? bot.charCodeAt(j) - 48 : 0);
    if (diff < 0) {
      diff += 10;
      borrow = 1;
    } else {
      borrow = 0;
    }
    out = String.fromCharCode(diff + 48) + out;
    i--;
    j--;
  }

  const normalized = normalizeDigits(out);
  return negative ? '-' + normalized : normalized;
}

/**
 * Inserts thousands commas into an integer digit string (e.g., "1000000" -> "1,000,000").
 */
function addCommas(intDigits: string): string {
  let out = '';
  let count = 0;
  for (let i = intDigits.length - 1; i >= 0; i--) {
    if (count > 0 && count % 3 == 0) {
      out = ',' + out;
    }
    out = intDigits.charAt(i) + out;
    count++;
  }
  return out;
}

/**
 * Formats an integer minor-unit string into a human-readable currency string.
 * Example: formatMinorUnits("1500000", 6, "USDC") -> "1.500000 USDC"
 */
export function formatMinorUnits(minorStr: string, decimals: i32, symbol: string = ''): string {
  if (minorStr.length == 0) return symbol.length > 0 ? `0 ${symbol}` : '0';

  const isNeg = minorStr.charCodeAt(0) == 45;
  const rawDigits = isNeg ? minorStr.slice(1) : minorStr;
  if (!isValidUnsignedInt(rawDigits)) return 'NaN';

  const digits = normalizeDigits(rawDigits);
  let formatted: string;

  if (decimals <= 0) {
    formatted = addCommas(digits);
  } else if (digits.length <= decimals) {
    const padded = digits.padStart(decimals, '0');
    formatted = `0.${padded}`;
  } else {
    const splitIdx = digits.length - decimals;
    const whole = addCommas(digits.slice(0, splitIdx));
    const frac = digits.slice(splitIdx);
    formatted = `${whole}.${frac}`;
  }

  const signed = isNeg ? `-${formatted}` : formatted;
  return symbol.length > 0 ? `${signed} ${symbol}` : signed;
}

/**
 * Parses a decimal string (e.g., "12.5") into minor units ("12500000" for decimals=6).
 * Returns "NaN" if input is invalid or has more fractional digits than `decimals`.
 */
export function parseMajorToMinor(majorStr: string, decimals: i32): string {
  const trimmed = majorStr.trim();
  if (trimmed.length == 0 || decimals < 0) return 'NaN';

  const dotIdx = trimmed.indexOf('.');
  let wholePart: string;
  let fracPart: string;

  if (dotIdx == -1) {
    wholePart = trimmed;
    fracPart = '';
  } else {
    if (trimmed.indexOf('.', dotIdx + 1) != -1) return 'NaN';
    wholePart = trimmed.slice(0, dotIdx);
    fracPart = trimmed.slice(dotIdx + 1);
  }

  if (wholePart.length == 0) wholePart = '0';
  if (!isValidUnsignedInt(wholePart)) return 'NaN';
  if (fracPart.length > 0 && !isValidUnsignedInt(fracPart)) return 'NaN';
  if (fracPart.length > decimals) return 'NaN';

  const paddedFrac = fracPart.padEnd(decimals, '0');
  return normalizeDigits(wholePart + paddedFrac);
}

/**
 * Splits a minor-unit total equally among `count` participants.
 * Returns a JSON array string of minor-unit amounts (e.g., '["334","333","333"]').
 * Remainder units are distributed deterministically to the first `remainder` slots.
 */
export function splitMinorEqual(totalMinor: string, count: i32): string {
  if (!isValidUnsignedInt(totalMinor) || count <= 0) return '[]';

  const digits = normalizeDigits(totalMinor);
  let quotient = '';
  let rem: i64 = 0;
  const divisor: i64 = <i64>count;

  for (let i = 0; i < digits.length; i++) {
    const cur = rem * 10 + <i64>(digits.charCodeAt(i) - 48);
    const q = cur / divisor;
    rem = cur % divisor;
    if (quotient.length > 0 || q > 0) {
      quotient += String.fromCharCode(<i32>q + 48);
    }
  }

  const baseShare = quotient.length > 0 ? quotient : '0';
  const plusOneShare = addMinorUnits(baseShare, '1');

  let json = '[';
  for (let i = 0; i < count; i++) {
    if (i > 0) json += ',';
    const share = <i64>i < rem ? plusOneShare : baseShare;
    json += `"${share}"`;
  }
  json += ']';
  return json;
}
