// ─── Client ──────────────────────────────────────────────────────────────────
export { HypayClient } from "./client";

// ─── Types & Enums ───────────────────────────────────────────────────────────
export {
  // Configuration
  type HypayConfig,
  type HypayHooks,
  type RequestContext,
  type ResponseContext,

  // Enums
  Coin,
  PageLang,
  TashType,
  Bank,
  Brand,
  Issuer,
  HKNewStatus,
  SpecialCardType,

  // Shared interfaces
  type ClientData,
  type InvoiceParams,
  type InvoiceItem,

  // Pay Protocol (Payment Page)
  type PayPageParams,
  type PayPageSubscriptionParams,

  // APISign
  type APISignResponse,

  // Verify
  type VerifyParams,
  type VerifyResponse,

  // Soft Protocol
  type SoftTokenParams,
  type SoftWalletParams,
  type SoftParams,
  type SoftResponse,
  type MoreDataFields,

  // Token
  type GetTokenParams,
  type GetTokenResponse,

  // Commit Transaction
  type CommitTransParams,
  type CommitTransResponse,

  // Cancel Transaction
  type CancelTransParams,
  type CancelTransResponse,

  // Refund (zikoyAPI)
  type RefundParams,
  type RefundResponse,

  // Refund by Token (PAYout)
  type RefundByTokenParams,

  // HK (Standing Order / Subscription)
  type HKStatusParams,
  type HKStatusResponse,

  // Invoice
  type PrintInvoiceParams,

  // Offline Invoice
  type OfflineInvoiceParams,
  type CashInvoiceParams,
  type CheckInvoiceParams,
  type MultiCheckInvoiceParams,
  type OfflineInvoiceBaseParams,

  // Payment Page Response
  type PaymentPageResponse,

  // J5 Transaction Charge
  type J5ChargeParams,

  // Errors
  HypayError,
  HypayNetworkError,
  HypayTimeoutError,
} from "./types";

// ─── Helpers ─────────────────────────────────────────────────────────────────
export {
  // Query string
  parseQueryString,
  toQueryString,
  serializeParams,

  // URL parsing
  parseRedirectUrl,
  parsePaymentPageResponse,

  // Token helpers
  parseTokef,

  // Invoice items
  buildItemsString,
  calculateItemsTotal,

  // Validation
  isValidMasof,
  isTestMasof,
  isValidToken,
  isValidEmail,
  isValidIsraeliId,
} from "./helpers";

// ─── Error Utilities ─────────────────────────────────────────────────────────
export {
  HYPAY_ERROR_CODES,
  SHVA_ERROR_CODES,
  ALL_ERROR_CODES,
  getErrorMessage,
  isSuccessCode,
  isShvaError,
  isHypayError,
} from "./errors";
