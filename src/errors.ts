/**
 * Mapping of Hypay-specific error codes (201-999) to their English descriptions.
 */
export const HYPAY_ERROR_CODES: Record<string, string> = {
  "33": "Refund amount is greater than the original transaction amount",
  "250": "Deal does not exist or already committed",
  "400": "Sum of items differs from transaction amount",
  "401": "First or last name is required",
  "402": "Transaction information (Info) is required",
  "600": "Checking card number (J2)",
  "700": "Approved without charge (J5 credit line reservation)",
  "800": "Postpone transaction (delayed charge)",
  "901": "Terminal is not permitted to work in this method",
  "902": "Authentication error — reference differs from configured method",
  "903": "Number of payments exceeds terminal configuration",
  "905": "Wrong parameter value",
  "906": "Agreement does not exist",
  "910": "Token request from invalid transaction — add allowFalse=True",
  "920": "Deal does not exist or already committed/cancelled",
  "990": "Card details not fully readable",
  "996": "Terminal is not permitted to use token",
  "997": "Token is not valid",
  "998": "Deal cancelled",
  "999": "Communication error",
};

/**
 * Shva EMV error codes (000-777).
 * Errors 0-200 are from Shva (the Israeli credit card clearing house).
 */
export const SHVA_ERROR_CODES: Record<string, string> = {
  "0": "Approved",
  "000": "Approved",
  "1": "Card blocked — confiscate card",
  "001": "Card blocked",
  "2": "Stolen card — confiscate card",
  "002": "Stolen card — confiscate card",
  "3": "Call credit card company",
  "003": "Call credit card company",
  "4": "Transaction not approved",
  "004": "Transaction not approved",
  "5": "Forged card — confiscate card",
  "005": "Forged card — confiscate card",
  "6": "Incorrect ID or CVV",
  "006": "Rejected: incorrect CVV2",
  "7": "Must call credit card company",
  "007": "Rejected: incorrect CAVV/UCAF",
  "8": "Error building encryption key for blocked file",
  "008": "Rejected: incorrect AVS",
  "9": "Could not connect — call credit card company",
  "009": "Rejection — communication disconnect",
  "010": "Partial approval",
  "011": "Rejected: insufficient points/stars/miles/benefit",
  "012": "Card not authorized at this terminal",
  "013": "Rejected: incorrect balance code",
  "014": "Rejected: card not associated with network",
  "015": "Rejected: card not valid (expired)",
  "016": "Rejected: currency not authorized",
  "017": "Rejected: credit type not authorized for transaction",
  "026": "Rejected: incorrect ID",
  "033": "Invalid card",
  "036": "Expired card",
  "041": "Must query due to ceiling only for J2 transaction",
  "042": "Must query (not ceiling-only) for J2 transaction",
  "173": "Duplicate transaction",
};

/**
 * Combined error codes lookup (Hypay + Shva).
 */
export const ALL_ERROR_CODES: Record<string, string> = {
  ...SHVA_ERROR_CODES,
  ...HYPAY_ERROR_CODES,
};

/**
 * Look up the description for a CCode value from all known error codes.
 * Returns the description if known, or a generic message.
 */
export function getErrorMessage(ccode: string): string {
  return ALL_ERROR_CODES[ccode] ?? `Unknown error (CCode=${ccode})`;
}

/**
 * Check whether a CCode indicates a successful/valid response.
 * Codes 0, 600, 700, and 800 are considered non-error statuses:
 * - 0: Approved
 * - 600: Checking card number (J2)
 * - 700: Approved without charge (J5)
 * - 800: Postpone transaction
 */
export function isSuccessCode(ccode: string): boolean {
  return ccode === "0" || ccode === "600" || ccode === "700" || ccode === "800";
}

/**
 * Check whether a CCode is a Shva error (0-200 range, excluding success codes).
 */
export function isShvaError(ccode: string): boolean {
  const num = parseInt(ccode, 10);
  return !isNaN(num) && num >= 1 && num <= 200;
}

/**
 * Check whether a CCode is a Hypay server error (201-999 range, excluding valid codes).
 */
export function isHypayError(ccode: string): boolean {
  const num = parseInt(ccode, 10);
  if (isNaN(num)) return false;
  if (num === 600 || num === 700 || num === 800) return false;
  return num >= 201 && num <= 999;
}
