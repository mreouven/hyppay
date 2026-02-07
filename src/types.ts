// ─── Configuration ───────────────────────────────────────────────────────────

export interface HypayConfig {
  /** Terminal number in Hypay (10 digits). Starts with 00100 for test terminals. */
  masof: string;
  /** API key from terminal settings */
  apiKey: string;
  /** Password authentication value */
  passP?: string;
  /** Base URL override (defaults to https://pay.hyp.co.il/p/) */
  baseUrl?: string;
  /** HTTP request timeout in milliseconds (default: 30000) */
  timeout?: number;
  /**
   * Custom fetch implementation. Defaults to globalThis.fetch.
   * Useful for injecting a custom HTTP client (e.g., undici, node-fetch, or test mocks).
   */
  fetch?: typeof globalThis.fetch;
  /**
   * Lifecycle hooks for logging, metrics, and debugging.
   */
  hooks?: HypayHooks;
}

export interface HypayHooks {
  /** Called before every HTTP request */
  onRequest?: (context: RequestContext) => void | Promise<void>;
  /** Called after every HTTP response */
  onResponse?: (context: ResponseContext) => void | Promise<void>;
  /** Called when an error occurs */
  onError?: (error: HypayError, context: RequestContext) => void | Promise<void>;
}

export interface RequestContext {
  /** The action being performed (e.g., "soft", "getToken", "APISign") */
  action: string;
  /** HTTP method used */
  method: "GET" | "POST";
  /** Full request URL (for GET) or base URL (for POST) */
  url: string;
  /** Request parameters (serialized) */
  params: Record<string, string>;
}

export interface ResponseContext extends RequestContext {
  /** HTTP status code */
  statusCode: number;
  /** Raw response text */
  raw: string;
  /** Parsed response parameters */
  parsedParams: Record<string, string>;
  /** Request duration in milliseconds */
  durationMs: number;
}

// ─── Enums ───────────────────────────────────────────────────────────────────

export enum Coin {
  ILS = 1,
  USD = 2,
  EUR = 3,
  GBP = 4,
}

export enum PageLang {
  HEB = "HEB",
  ENG = "ENG",
}

export enum TashType {
  Regular = 1,
  Credit = 6,
}

export enum Bank {
  Isracard = 1,
  VisaCal = 2,
  Diners = 3,
  Amex = 4,
  MAX = 6,
  BIT = 99,
}

export enum Brand {
  PL = 0,
  MasterCard = 1,
  Visa = 2,
  Diners = 3,
  Amex = 4,
  Isracard = 5,
}

export enum Issuer {
  Foreign = 0,
  Isracard = 1,
  VisaCal = 2,
  JCB = 5,
  MAX = 6,
}

export enum HKNewStatus {
  Terminate = 1,
  Activate = 2,
}

export enum SpecialCardType {
  Default = "00",
  Immediate = "01",
  Club = "70",
  PetrolCard = "03",
  DualCard = "04",
  DualClub = "74",
  PetrolClub = "75",
  Chargeable = "06",
  Petrol = "08",
  Tourist = "99",
}

// ─── Shared Parameter Interfaces ─────────────────────────────────────────────

export interface ClientData {
  /** Client ID (9 digits, send 000000000 if not required) */
  UserId: string;
  /** Client first name */
  ClientName: string;
  /** Client last name */
  ClientLName?: string;
  /** Street name and house number */
  street?: string;
  /** City name */
  city?: string;
  /** Zip code */
  zip?: string;
  /** Phone number */
  phone?: string;
  /** Cell number */
  cell?: string;
  /** Client email */
  email?: string;
}

export interface InvoiceParams {
  /** Send invoice in email */
  SendHesh?: boolean;
  /** Invoice description or items string */
  heshDesc?: string;
  /** Invoice description contains items */
  Pritim?: boolean;
  /** Block transaction if item totals don't match Amount */
  blockItemValidation?: boolean;
  /** Invoice language: "he" or "en" */
  "EZ.lang"?: string;
  /** Additional text in email body */
  "EZ.email_text"?: string;
  /** Additional text in invoice body */
  "EZ.comment"?: string;
  /** CC emails (comma-separated, max 10) */
  "EZ.cc_emails"?: string;
  /** Invoice VAT rate (default 0.18, 1 = 1.00, 0 = 0.00) */
  "EZ.vat"?: number;
  /** Additional description in invoice header */
  "EZ.description"?: string;
  /** Customer company number/ID (BN Number). Required by law when > 5,000 ILS */
  "EZ.customer_crn"?: string;
  /** Create original documents in English/foreign currency (default 0) */
  "EZ.create_org_as_foreign"?: 0 | 1;
}

// ─── Invoice Item Helper ────────────────────────────────────────────────────

export interface InvoiceItem {
  /** Item code for bookkeeping (use "0" if unavailable) */
  code: string;
  /** Description of the item */
  description: string;
  /** Quantity */
  quantity: number;
  /** Price per item (including VAT) */
  price: number;
}

// ─── Pay Protocol (Payment Page) ────────────────────────────────────────────

export interface PayPageParams extends ClientData, InvoiceParams {
  /** Transaction information (displayed in reports) */
  Info: string;
  /** Purchase amount. If omitted, the client will be asked to type an amount (donations). */
  Amount?: number;
  /** Internal field for the website owner (returned to success page, not saved in Hypay) */
  Order?: string;
  /** Free text field returned in the response (not saved in Hypay servers) */
  Fild1?: string;
  /** Free text field returned in the response (not saved in Hypay servers) */
  Fild2?: string;
  /** Free text field returned in the response (not saved in Hypay servers) */
  Fild3?: string;
  /** Max number of payments selectable by the customer */
  Tash?: number;
  /** Payment type: regular (1) or credit (6) */
  tashType?: TashType;
  /** Fix payments to a fixed number (requires Tash) */
  FixTash?: boolean;
  /** Send payment confirmation by email */
  sendemail?: boolean;
  /** Different first payment amount */
  TashFirstPayment?: number;
  /** Return more data on the transaction (Bank, Brand, Issuer, L4digit, etc.) */
  MoreData?: boolean;
  /** Set 20-minute timeout on payment page (recommended) */
  pageTimeOut?: boolean;
  /** Payment page language */
  PageLang?: PageLang;
  /** Template number (1-15+) */
  tmp?: number;
  /** Billing currency */
  Coin?: Coin;
  /** Delayed transaction - code 800 */
  Postpone?: boolean;
  /**
   * Preserving line of credit.
   * - `true` = J5: preserve credit line for 3 days without cancel option
   * - `"J2"` = check card credibility without checking credit line
   */
  J5?: boolean | "J2";
  /** Show Tash text in English */
  ShowEngTashText?: boolean;
  /** Data encoded in UTF-8 */
  UTF8?: boolean;
  /** Return answer in UTF-8 */
  UTF8out?: boolean;
  /** Sign sent parameters in the response */
  Sign?: boolean;
  /** Hide payment buttons (Apple Pay, Google Pay, Bit) on the payment page */
  hideBtns?: boolean;
}

export interface PayPageSubscriptionParams extends PayPageParams {
  /** Pay Page in HK (standing order/subscription) mode */
  HK: true;
  /** Payment frequency in months */
  freq?: number;
  /** First payment date (YYYY-MM-DD) */
  FirstDate?: string;
  /** Number of payments (999 for unlimited) */
  Tash: number;
  /** Only close deal if first payment is approved */
  OnlyOnApprove?: boolean;
  /** Amount of a single initial transaction */
  TashFirstPayment?: number;
  /** Number of charges for the initial single transaction */
  FirstPaymentTash?: number;
}

// ─── APISign (Signature) ────────────────────────────────────────────────────

export interface APISignResponse {
  /** The full signed query string including the signature parameter */
  raw: string;
  /** The signature value */
  signature: string;
  /** Parsed key-value pairs from the response */
  params: Record<string, string>;
}

// ─── Verify ──────────────────────────────────────────────────────────────────

export interface VerifyParams {
  /** Transaction ID */
  Id: string;
  /** Credit card company answer code */
  CCode: string;
  /** Amount charged */
  Amount: string;
  /** Confirmation code */
  ACode: string;
  /** Internal field */
  Order?: string;
  /** Client first and last name */
  Fild1?: string;
  /** Client email */
  Fild2?: string;
  /** Client phone */
  Fild3?: string;
  /** Signature from the success page */
  Sign?: string;
  /** Additional MoreData fields */
  Bank?: string;
  Payments?: string;
  UserId?: string;
  Brand?: string;
  Issuer?: string;
  L4digit?: string;
  street?: string;
  city?: string;
  zip?: string;
  cell?: string;
  Coin?: string;
  Tmonth?: string;
  Tyear?: string;
  Hesh?: string;
  errMsg?: string;
  /** Catch-all for any additional parameters */
  [key: string]: string | undefined;
}

export interface VerifyResponse {
  /** Whether the verification succeeded (CCode === "0") */
  verified: boolean;
  /** CCode from the verify response */
  CCode: string;
  /** Raw response string */
  raw: string;
  /** Parsed parameters */
  params: Record<string, string>;
}

// ─── Soft Protocol (Server-side Transaction) ─────────────────────────────────

/** Standard Soft request with token/credit card details */
export interface SoftTokenParams extends ClientData, InvoiceParams {
  /** Token number (19 digits) or credit card number */
  CC: string;
  /** Month credit card validity (MM) */
  Tmonth: string;
  /** Year credit card validity (YYYY) */
  Tyear: string;
  /** Transaction information */
  Info: string;
  /** Purchase amount */
  Amount: number;
  /** Number of installments */
  Tash?: number;
  /** Payment type */
  tashType?: TashType;
  /** Different first payment amount */
  TashFirstPayment?: number;
  /** Billing currency */
  Coin?: Coin;
  /** Delayed transaction */
  Postpone?: boolean;
  /** Making a deal with token (required when CC is a token) */
  Token?: boolean;
  /** Terminal owner of the token (requires special authorization) */
  tOwner?: string;
  /** Preserving line of credit */
  J5?: boolean | "J2";
  /** Confirmation number for reuse */
  AuthNum?: string;
  /** CVV (not saved, required if terminal demands it) */
  cvv?: string;
  /** Data encoded in UTF-8 */
  UTF8?: boolean;
  /** Return answer in UTF-8 */
  UTF8out?: boolean;
  /** Return more data */
  MoreData?: boolean;
  /** Send payment confirmation by email */
  sendemail?: boolean;
  /** Send invoice by SMS (requires SMS package) */
  sendHeshSMS?: boolean;
  /** Free text fields (returned, not saved in Hypay) */
  Fild1?: string;
  Fild2?: string;
  Fild3?: string;
  /** Internal field for website owner (not saved in Hypay) */
  Order?: string;
  /** Refund password (for PAYout refund transactions) */
  zPass?: string;
}

/** Soft request with WalletToken (Apple Pay / Google Pay) - replaces CC, Tmonth, Tyear */
export interface SoftWalletParams extends ClientData, InvoiceParams {
  /** Wallet token JSON from Apple Pay or Google Pay */
  WalletToken: string;
  /** Transaction information */
  Info: string;
  /** Purchase amount */
  Amount: number;
  /** Number of installments */
  Tash?: number;
  /** Payment type */
  tashType?: TashType;
  /** Different first payment amount */
  TashFirstPayment?: number;
  /** Billing currency */
  Coin?: Coin;
  /** Delayed transaction */
  Postpone?: boolean;
  /** Preserving line of credit */
  J5?: boolean | "J2";
  /** CVV */
  cvv?: string;
  /** Data encoded in UTF-8 */
  UTF8?: boolean;
  /** Return answer in UTF-8 */
  UTF8out?: boolean;
  /** Return more data */
  MoreData?: boolean;
  /** Send payment confirmation by email */
  sendemail?: boolean;
  /** Send invoice by SMS */
  sendHeshSMS?: boolean;
  /** Free text fields */
  Fild1?: string;
  Fild2?: string;
  Fild3?: string;
  /** Internal field */
  Order?: string;
}

/** Union type: either token-based or wallet-based soft request */
export type SoftParams = SoftTokenParams | SoftWalletParams;

export interface SoftResponse {
  /** Transaction ID in Hypay */
  Id: string;
  /** Credit card company answer (0 = success) */
  CCode: string;
  /** Amount actually charged */
  Amount: string;
  /** Confirmation code from credit card company */
  ACode: string;
  /** Free text fields */
  Fild1?: string;
  Fild2?: string;
  Fild3?: string;
  /** Invoice number (returns "EZ" for EzCount) */
  Hesh?: string;
  /** UID for binding between transaction steps (e.g., J5 charge) */
  UID?: string;
  /** Error message from credit card company */
  errMsg?: string;
  /** Raw response string */
  raw: string;
  /** All parsed parameters (includes MoreData fields when MoreData=True) */
  params: Record<string, string>;
}

/** All additional fields returned when MoreData=True in Soft/Pay responses */
export interface MoreDataFields {
  /** Acquirer: Isracard=1, VisaCal=2, Diners=3, Amex=4, MAX=6, BIT=99 */
  Bank?: string;
  /** Transaction type (Contactless, EMV, ApplePay, GooglePay, etc.) */
  TransType?: string;
  /** Number of payments charged */
  Payments?: string;
  /** Number of regular payments (excluding first) */
  noKPayments?: string;
  /** First payment amount */
  nFirstPayment?: string;
  /** First payment calculated */
  firstPayment?: string;
  /** Client ID */
  UserId?: string;
  /** Brand: PL=0, MasterCard=1, Visa=2, Diners=3, Amex=4, Isracard=5 */
  Brand?: string;
  /** Issuer: Isracard=1, VisaCal=2, JCB=5, MAX=6, Foreign=0 */
  Issuer?: string;
  /** Last 4 digits of credit card */
  L4digit?: string;
  /** Client first name */
  firstname?: string;
  /** Client last name */
  lastname?: string;
  /** Transaction info */
  info?: string;
  /** Street */
  street?: string;
  /** City */
  city?: string;
  /** Zip */
  zip?: string;
  /** Cell */
  cell?: string;
  /** Email */
  email?: string;
  /** Currency: 1=ILS, 2=USD, 3=EUR, 4=GBP */
  Coin?: string;
  /** Month credit card validity (MM) */
  Tmonth?: string;
  /** Year credit card validity (YYYY) */
  Tyear?: string;
  /** Invoice number */
  Hesh?: string;
  /** UID for future bindings */
  UID?: string;
  /** Special card type (00=default, 01=Immediate, 70=Club, etc.) */
  spType?: string;
  /** BIN - first 6 digits of payment card */
  bincard?: string;
  /** Card name (e.g., "(????) Cal") */
  CardName?: string;
  /** Payment type used */
  tashType?: string;
  /** TashFirstPayment returned */
  TashFirstPayment?: string;
}

// ─── Get Token ───────────────────────────────────────────────────────────────

export interface GetTokenParams {
  /** Transaction number from a previous Pay/Soft transaction */
  TransId: string;
  /** Free text fields (returned, not saved) */
  Fild1?: string;
  Fild2?: string;
  Fild3?: string;
  /**
   * Allow token from invalid transaction status.
   * Must be True to get token from transactions with non-standard statuses.
   */
  allowFalse?: boolean;
}

export interface GetTokenResponse {
  /** Transaction number */
  Id: string;
  /** Status code (0 = success) */
  CCode: string;
  /** Token number (19 digits) */
  Token: string;
  /** Credit card validity in YYMM format (save for future use) */
  Tokef: string;
  /** Parsed month from Tokef (MM) - convenience field */
  Tmonth: string;
  /** Parsed year from Tokef (YYYY) - convenience field */
  Tyear: string;
  /** Free text fields */
  Fild1?: string;
  Fild2?: string;
  Fild3?: string;
  /** Raw response string */
  raw: string;
  /** All parsed parameters */
  params: Record<string, string>;
}

// ─── Commit Transaction ─────────────────────────────────────────────────────

export interface CommitTransParams {
  /** Transaction ID to commit */
  TransId: string;
  /** Send invoice in email */
  SendHesh?: boolean;
  /** Invoice description */
  heshDesc?: string;
  /** Invoice contains items */
  Pritim?: boolean;
  /** Send invoice by SMS */
  sendHeshSMS?: boolean;
  /** Data encoded in UTF-8 */
  UTF8?: boolean;
  /** Return answer in UTF-8 */
  UTF8out?: boolean;
}

export interface CommitTransResponse {
  /** Transaction ID */
  Id: string;
  /** Status code (0 = success, 250 = doesn't exist or already committed) */
  CCode: string;
  /** Invoice number created */
  HeshASM?: string;
  /** Free text fields */
  Fild1?: string;
  Fild2?: string;
  Fild3?: string;
  /** Raw response string */
  raw: string;
  /** All parsed parameters */
  params: Record<string, string>;
}

// ─── Cancel Transaction ─────────────────────────────────────────────────────

export interface CancelTransParams {
  /** Transaction ID to cancel */
  TransId: string;
}

export interface CancelTransResponse {
  /** Transaction ID */
  TransId: string;
  /** Status code (0 = success, 920 = doesn't exist or already committed) */
  CCode: string;
  /** Invoice number (returns "EZ" for EzCount) */
  Hesh?: string;
  /** Raw response string */
  raw: string;
  /** All parsed parameters */
  params: Record<string, string>;
}

// ─── Refund Transaction (zikoyAPI - by TransId) ─────────────────────────────

export interface RefundParams {
  /** Original transaction ID to refund */
  TransId: string;
  /** Refund amount (must not exceed original transaction amount) */
  Amount: number;
  /** Number of refund payments */
  Tash?: number;
  /** Send credit invoice in email */
  SendHesh?: boolean;
  /** Data encoded in UTF-8 */
  UTF8?: boolean;
  /** Return answer in UTF-8 */
  UTF8out?: boolean;
}

export interface RefundResponse {
  /** New refund transaction ID in Hypay */
  Id: string;
  /** Status code (0 = success, 33 = amount exceeds original) */
  CCode: string;
  /** Confirmation code from credit card company */
  ACode?: string;
  /** Invoice number created */
  HeshASM?: string;
  /** Raw response string */
  raw: string;
  /** All parsed parameters */
  params: Record<string, string>;
}

// ─── Refund by Token (PAYout via Soft + zPass) ──────────────────────────────

export interface RefundByTokenParams extends ClientData, InvoiceParams {
  /** Token number (19 digits) */
  CC: string;
  /** Month credit card validity (MM) */
  Tmonth: string;
  /** Year credit card validity (YYYY) */
  Tyear: string;
  /** Refund amount (positive number) */
  Amount: number;
  /** Transaction information */
  Info: string;
  /**
   * Secret refund password (sent to terminal owner's cell phone).
   * Non-interchangeable.
   */
  zPass: string;
  /** Making a deal with token */
  Token?: boolean;
  /** Internal field */
  Order?: string;
  /** Data encoded in UTF-8 */
  UTF8?: boolean;
  /** Return answer in UTF-8 */
  UTF8out?: boolean;
  /** CVV (if required by terminal) */
  cvv?: string;
  /** Send payment confirmation by email */
  sendemail?: boolean;
}

// ─── HK (Standing Order / Subscription) Status ──────────────────────────────

export interface HKStatusParams {
  /** Agreement number */
  HKId: string;
  /** New status: 1 = Terminate, 2 = Activate */
  NewStat: HKNewStatus;
}

export interface HKStatusResponse {
  /** Agreement number */
  HKId: string;
  /** Status code (0 = success, 905 = wrong param, 906 = agreement doesn't exist) */
  CCode: string;
  /** Raw response string */
  raw: string;
  /** All parsed parameters */
  params: Record<string, string>;
}

// ─── Print Invoice ──────────────────────────────────────────────────────────

export interface PrintInvoiceParams {
  /** Transaction ID of the wanted invoice (if passed, asm is not required) */
  TransId?: string;
  /** Invoice ID for printing */
  asm?: string;
  /**
   * Invoice type:
   * - `HTML`: Returns old-system invoice in HTML format
   * - `PDF`: Returns digitally signed PDF (may take up to 20 min from transaction)
   * - `EZCOUNT`: New EZCount system invoice
   * - `NEW`: Prints all unprinted invoices in HTML
   */
  type: "HTML" | "PDF" | "EZCOUNT" | "NEW";
  /** True = authentic copy ("נאמן למקור"), False = copy ("העתק") */
  HeshORCopy?: boolean;
}

// ─── Offline Invoice (Cash / Check / Multi) ─────────────────────────────────

export interface OfflineInvoiceBaseParams extends ClientData, InvoiceParams {
  /** Transaction information */
  Info: string;
  /** Total amount */
  Amount: number;
  /** Data encoded in UTF-8 */
  UTF8?: boolean;
  /** Return answer in UTF-8 */
  UTF8out?: boolean;
}

export interface CashInvoiceParams extends OfflineInvoiceBaseParams {
  /** Transaction type */
  TransType: "Cash";
}

export interface CheckInvoiceParams extends OfflineInvoiceBaseParams {
  /** Transaction type */
  TransType: "Check";
  /** Bank number */
  Bank: string;
  /** Branch number */
  Snif: string;
  /** Account number */
  PAN: string;
  /** Check number */
  CheckNum: string;
  /** Check date (YYYYMMDD) */
  Date: string;
}

export interface MultiCheckInvoiceParams extends OfflineInvoiceBaseParams {
  /** Transaction type */
  TransType: "Multi";
  /** Bank numbers (comma-separated, use space for cash entries) */
  Bank: string;
  /** Branch numbers (comma-separated) */
  Snif: string;
  /** Account numbers (comma-separated) */
  PAN: string;
  /** Check numbers (comma-separated) */
  CheckNum: string;
  /** Check dates (comma-separated, YYYYMMDD format) */
  Date: string;
  /** Amounts per check (comma-separated) */
  Amount: number;
}

export type OfflineInvoiceParams = CashInvoiceParams | CheckInvoiceParams | MultiCheckInvoiceParams;

// ─── Payment Page Success/Failure Response ──────────────────────────────────

export interface PaymentPageResponse {
  /** Transaction ID in Hypay */
  Id: string;
  /** Credit card company answer (0 = success, 902 = verification error) */
  CCode: string;
  /** Amount charged */
  Amount: string;
  /** Confirmation code */
  ACode: string;
  /** Internal field (returned, not saved) */
  Order?: string;
  /** Client first and last name */
  Fild1?: string;
  /** Client email */
  Fild2?: string;
  /** Client phone */
  Fild3?: string;
  /** Signature (only when Sign=True was sent) */
  Sign?: string;
  /** HK agreement ID (only for subscription payments) */
  HKId?: string;
  /** Error message */
  errMsg?: string;
  /** All MoreData fields (when MoreData=True was sent) */
  Bank?: string;
  TransType?: string;
  Payments?: string;
  UserId?: string;
  Brand?: string;
  Issuer?: string;
  L4digit?: string;
  street?: string;
  city?: string;
  zip?: string;
  cell?: string;
  Coin?: string;
  Tmonth?: string;
  Tyear?: string;
  Hesh?: string;
  UID?: string;
  spType?: string;
  bincard?: string;
  /** Catch-all */
  [key: string]: string | undefined;
}

// ─── J5 Transaction Charge ──────────────────────────────────────────────────

export interface J5ChargeParams {
  /** UID from the original J5 transaction response (MoreData=True required) */
  "inputObj.originalUid": string;
  /**
   * Amount to charge in agorot (100 agorot = 1 ILS).
   * Must be equal to or less than the original J5 transaction amount.
   * Example: 500 = 5 ILS
   */
  "inputObj.originalAmount": number;
  /** ACode from the original J5 transaction response */
  AuthNum: string;
  /** Static SHVA parameter, always 7 */
  "inputObj.authorizationCodeManpik": 7;
}

// ─── Errors ─────────────────────────────────────────────────────────────────

export class HypayError extends Error {
  /** CCode error number */
  public readonly code: string;
  /** Full raw response */
  public readonly raw: string;
  /** All parsed response parameters */
  public readonly params: Record<string, string>;

  constructor(message: string, code: string, raw: string, params: Record<string, string>) {
    super(message);
    this.name = "HypayError";
    this.code = code;
    this.raw = raw;
    this.params = params;
  }
}

export class HypayNetworkError extends Error {
  /** The original cause */
  public readonly cause: unknown;

  constructor(message: string, cause: unknown) {
    super(message);
    this.name = "HypayNetworkError";
    this.cause = cause;
  }
}

export class HypayTimeoutError extends Error {
  /** Timeout in milliseconds */
  public readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`Request timed out after ${timeoutMs}ms`);
    this.name = "HypayTimeoutError";
    this.timeoutMs = timeoutMs;
  }
}
