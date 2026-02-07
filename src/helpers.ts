import type { InvoiceItem, PaymentPageResponse } from "./types";

// ─── Query String Parsing ────────────────────────────────────────────────────

/**
 * Parse a URL-encoded query string (key=value&key2=value2) into a Record.
 * Handles edge cases: empty strings, missing values, encoded characters.
 */
export function parseQueryString(qs: string): Record<string, string> {
  const result: Record<string, string> = {};
  const trimmed = qs.trim();
  if (!trimmed) return result;

  for (const pair of trimmed.split("&")) {
    const eqIndex = pair.indexOf("=");
    if (eqIndex === -1) {
      const key = decodeURIComponent(pair);
      if (key) result[key] = "";
    } else {
      const key = decodeURIComponent(pair.slice(0, eqIndex));
      const value = decodeURIComponent(pair.slice(eqIndex + 1));
      if (key) result[key] = value;
    }
  }
  return result;
}

/**
 * Convert a Record to a URL-encoded query string.
 * Skips undefined values.
 */
export function toQueryString(params: Record<string, string | number | boolean | undefined>): string {
  const parts: string[] = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue;
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
  }
  return parts.join("&");
}

/**
 * Convert boolean values to "True"/"False" strings as expected by the Hypay API.
 * Passes through strings and numbers unchanged. Filters undefined.
 */
export function serializeParams(params: Record<string, unknown>): Record<string, string | number | boolean | undefined> {
  const result: Record<string, string | number | boolean | undefined> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue;
    if (typeof value === "boolean") {
      result[key] = value ? "True" : "False";
    } else {
      result[key] = value as string | number;
    }
  }
  return result;
}

// ─── URL Parsing ─────────────────────────────────────────────────────────────

/**
 * Parse a success/failure page redirect URL into its query parameters.
 *
 * @example
 * const params = parseRedirectUrl(
 *   "https://example.com/success?Id=123&CCode=0&Amount=10&ACode=0012345"
 * );
 * // { Id: "123", CCode: "0", Amount: "10", ACode: "0012345" }
 */
export function parseRedirectUrl(url: string): Record<string, string> {
  const qsIndex = url.indexOf("?");
  if (qsIndex === -1) return {};
  return parseQueryString(url.slice(qsIndex + 1));
}

/**
 * Parse a success/failure page redirect URL into a typed PaymentPageResponse.
 *
 * @example
 * const response = parsePaymentPageResponse(
 *   "https://example.com/success?Id=123&CCode=0&Amount=10&ACode=0012345&Fild1=John"
 * );
 * console.log(response.Id); // "123"
 * console.log(response.CCode); // "0"
 */
export function parsePaymentPageResponse(url: string): PaymentPageResponse {
  const params = parseRedirectUrl(url);
  return params as unknown as PaymentPageResponse;
}

// ─── Token Helpers ───────────────────────────────────────────────────────────

/**
 * Parse a Tokef value (YYMM format) into separate Tmonth and Tyear values
 * as required by the Soft protocol.
 *
 * @example
 * parseTokef("2504"); // { Tmonth: "04", Tyear: "2025" }
 * parseTokef("3112"); // { Tmonth: "12", Tyear: "2031" }
 */
export function parseTokef(tokef: string): { Tmonth: string; Tyear: string } {
  if (!tokef || tokef.length !== 4) {
    throw new Error(`Invalid Tokef format: "${tokef}". Expected 4-digit YYMM string.`);
  }
  const yy = tokef.slice(0, 2);
  const mm = tokef.slice(2, 4);
  return {
    Tmonth: mm,
    Tyear: `20${yy}`,
  };
}

// ─── Invoice Items ───────────────────────────────────────────────────────────

/**
 * Build the heshDesc items string for EzCount invoices.
 *
 * Each item is formatted as: [code~description~quantity~price]
 *
 * **Important:** The total (sum of quantity * price for each item) must match
 * the Amount parameter, otherwise CCode=16 is returned. If blockItemValidation=True
 * is set, CCode=400 is returned instead.
 *
 * @example
 * buildItemsString([
 *   { code: "0", description: "Item 1", quantity: 1, price: 8 },
 *   { code: "0", description: "Item 2", quantity: 2, price: 1 },
 * ]);
 * // "[0~Item 1~1~8][0~Item 2~2~1]"  (total = 10)
 */
export function buildItemsString(items: InvoiceItem[]): string {
  return items
    .map((item) => `[${item.code}~${item.description}~${item.quantity}~${item.price}]`)
    .join("");
}

/**
 * Calculate the total amount from a list of invoice items.
 * Useful for validating that items match the Amount parameter before sending.
 *
 * @example
 * calculateItemsTotal([
 *   { code: "0", description: "Item 1", quantity: 1, price: 8 },
 *   { code: "0", description: "Item 2", quantity: 2, price: 1 },
 * ]);
 * // 10
 */
export function calculateItemsTotal(items: InvoiceItem[]): number {
  return items.reduce((sum, item) => sum + item.quantity * item.price, 0);
}

// ─── Validation Helpers ──────────────────────────────────────────────────────

/**
 * Validate a Masof (terminal number) format.
 * Must be exactly 10 digits. Starts with 00100 for test terminals.
 */
export function isValidMasof(masof: string): boolean {
  return /^\d{10}$/.test(masof);
}

/**
 * Check if a Masof is a test terminal (starts with 00100).
 */
export function isTestMasof(masof: string): boolean {
  return isValidMasof(masof) && masof.startsWith("00100");
}

/**
 * Validate a token format. Must be exactly 19 digits.
 */
export function isValidToken(token: string): boolean {
  return /^\d{19}$/.test(token);
}

/**
 * Validate an email format (basic check).
 * Note: The Hypay API does NOT validate email format.
 */
export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/**
 * Validate Israeli ID number (Teudat Zehut) using the Luhn-like algorithm.
 * Returns true for valid IDs, or for the special test values (000000000, 890108558).
 */
export function isValidIsraeliId(id: string): boolean {
  if (!/^\d{9}$/.test(id)) return false;
  if (id === "000000000") return true;

  let sum = 0;
  for (let i = 0; i < 9; i++) {
    let digit = parseInt(id[i], 10) * ((i % 2) + 1);
    if (digit > 9) digit -= 9;
    sum += digit;
  }
  return sum % 10 === 0;
}
