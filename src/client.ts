import type {
  HypayConfig,
  HypayHooks,
  RequestContext,
  PayPageParams,
  PayPageSubscriptionParams,
  SoftParams,
  SoftResponse,
  SoftTokenParams,
  GetTokenParams,
  GetTokenResponse,
  CommitTransParams,
  CommitTransResponse,
  CancelTransParams,
  CancelTransResponse,
  RefundParams,
  RefundResponse,
  RefundByTokenParams,
  HKStatusParams,
  HKStatusResponse,
  PrintInvoiceParams,
  APISignResponse,
  VerifyParams,
  VerifyResponse,
  OfflineInvoiceParams,
  J5ChargeParams,
} from "./types";
import { HypayError, HypayNetworkError, HypayTimeoutError } from "./types";
import { parseQueryString, toQueryString, serializeParams, parseTokef } from "./helpers";
import { getErrorMessage, isSuccessCode } from "./errors";

const DEFAULT_BASE_URL = "https://pay.hyp.co.il/p/";
const DEFAULT_TIMEOUT = 30_000;


/**
 * The main client class for interacting with the Hypay API.
 * 
 * @example
 * ```ts
 * const client = new HypayClient({
 *   masof: "your-masof",
 *   apiKey: "your-api-key",
 *   passP: "your-passp",
 * });
 * ```
 */
export class HypayClient {
  private readonly masof: string;
  private readonly apiKey: string;
  private readonly passP?: string;
  private readonly baseUrl: string;
  private readonly timeout: number;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly hooks: HypayHooks;

  constructor(config: HypayConfig) {
    this.masof = config.masof;
    this.apiKey = config.apiKey;
    this.passP = config.passP;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/?$/, "/");
    this.timeout = config.timeout ?? DEFAULT_TIMEOUT;
    this.fetchFn = config.fetch ?? globalThis.fetch;
    this.hooks = config.hooks ?? {};
  }

  // ─── Low-level HTTP ──────────────────────────────────────────────────────

  /**
   * Make a GET request to the Hypay API.
   * All API calls use GET by default, which is the most common method for Hypay.
   */
  private async requestGet(
    action: string,
    params: Record<string, unknown>,
  ): Promise<{ raw: string; params: Record<string, string> }> {
    const serialized = serializeParams(params);
    const qs = toQueryString(serialized);
    const url = `${this.baseUrl}?${qs}`;

    const context: RequestContext = {
      action,
      method: "GET",
      url,
      params: Object.fromEntries(
        Object.entries(serialized)
          .filter(([, v]) => v !== undefined)
          .map(([k, v]) => [k, String(v)]),
      ),
    };

    await this.hooks.onRequest?.(context);
    const start = Date.now();

    let response: Response;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeout);
      try {
        response = await this.fetchFn(url, { signal: controller.signal });
      } finally {
        clearTimeout(timer);
      }
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") {
        throw new HypayTimeoutError(this.timeout);
      }
      throw new HypayNetworkError(
        `Network error while calling Hypay API: ${err instanceof Error ? err.message : String(err)}`,
        err,
      );
    }

    const text = await response.text();
    const parsed = parseQueryString(text);
    const durationMs = Date.now() - start;

    await this.hooks.onResponse?.({
      ...context,
      statusCode: response.status,
      raw: text,
      parsedParams: parsed,
      durationMs,
    });

    return { raw: text, params: parsed };
  }

  /**
   * Make a POST request to the Hypay API.
   * Use for actions that send large payloads (e.g., WalletToken with Apple Pay).
   */
  private async requestPost(
    action: string,
    params: Record<string, unknown>,
  ): Promise<{ raw: string; params: Record<string, string> }> {
    const serialized = serializeParams(params);
    const body = toQueryString(serialized);

    const context: RequestContext = {
      action,
      method: "POST",
      url: this.baseUrl,
      params: Object.fromEntries(
        Object.entries(serialized)
          .filter(([, v]) => v !== undefined)
          .map(([k, v]) => [k, String(v)]),
      ),
    };

    await this.hooks.onRequest?.(context);
    const start = Date.now();

    let response: Response;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeout);
      try {
        response = await this.fetchFn(this.baseUrl, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body,
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timer);
      }
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") {
        throw new HypayTimeoutError(this.timeout);
      }
      throw new HypayNetworkError(
        `Network error while calling Hypay API: ${err instanceof Error ? err.message : String(err)}`,
        err,
      );
    }

    const text = await response.text();
    const parsed = parseQueryString(text);
    const durationMs = Date.now() - start;

    await this.hooks.onResponse?.({
      ...context,
      statusCode: response.status,
      raw: text,
      parsedParams: parsed,
      durationMs,
    });

    return { raw: text, params: parsed };
  }

  /**
   * Unified request method. Defaults to GET, uses POST for wallet/large payloads.
   */
  private async request(
    action: string,
    params: Record<string, unknown>,
    method: "GET" | "POST" = "GET",
  ): Promise<{ raw: string; params: Record<string, string> }> {
    return method === "POST"
      ? this.requestPost(action, params)
      : this.requestGet(action, params);
  }

  private authParams(): Record<string, string | undefined> {
    return {
      Masof: this.masof,
      PassP: this.passP,
    };
  }

  private throwIfError(parsed: Record<string, string>, raw: string, context?: RequestContext): void {
    if (parsed.CCode && !isSuccessCode(parsed.CCode)) {
      const error = new HypayError(getErrorMessage(parsed.CCode), parsed.CCode, raw, parsed);
      if (context) {
        this.hooks.onError?.(error, context);
      }
      throw error;
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  PAY PROTOCOL — Payment Page
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * **Step 1** — Sign payment page parameters (APISign + What=SIGN).
   *
   * This generates a `signature` that must be appended to the payment page URL.
   * The signature prevents parameter tampering on the client side.
   *
   * Requires "Verify by signature in the payment page" enabled in terminal settings.
   *
   * @example
   * ```ts
   * const result = await client.sign({
   *   Info: "Order #123",
   *   Amount: 100,
   *   UserId: "203269535",
   *   ClientName: "Israel",
   *   Coin: Coin.ILS,
   *   Sign: true,
   *   UTF8: true,
   *   UTF8out: true,
   *   MoreData: true,
   * });
   * console.log(result.signature);
   * ```
   */
  async sign(params: PayPageParams | PayPageSubscriptionParams): Promise<APISignResponse> {
    const allParams: Record<string, unknown> = {
      action: "APISign",
      What: "SIGN",
      KEY: this.apiKey,
      ...this.authParams(),
      ...params,
    };

    const { raw, params: parsed } = await this.request("APISign", allParams);
    return {
      raw,
      signature: parsed.signature ?? "",
      params: parsed,
    };
  }

  /**
   * **Step 2** — Build the full payment page URL from a signed query string.
   *
   * @param signedQueryString - The raw result from `sign()`.
   */
  buildPaymentPageUrl(signedQueryString: string): string {
    return `${this.baseUrl}?${signedQueryString}`;
  }

  /**
   * **Steps 1 + 2 combined** — Sign parameters and return the full payment page URL.
   *
   * @example
   * ```ts
   * const url = await client.createPaymentPageUrl({
   *   Info: "Order #123",
   *   Amount: 100,
   *   UserId: "203269535",
   *   ClientName: "Israel",
   *   Coin: Coin.ILS,
   *   Sign: true,
   *   UTF8: true,
   *   UTF8out: true,
   * });
   * // Redirect the customer to `url`
   * ```
   */
  async createPaymentPageUrl(params: PayPageParams | PayPageSubscriptionParams): Promise<string> {
    const signResult = await this.sign(params);
    return this.buildPaymentPageUrl(signResult.raw);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  VERIFICATION — Verify transaction signature
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * **Step 4** — Verify a transaction using parameters from the success page.
   *
   * Takes the query parameters from the success/failure redirect URL and verifies
   * them against the Hypay server. Returns `verified: true` when `CCode === "0"`,
   * `CCode === "902"` means verification failed.
   *
   * Requires "Verify by signature in the payment page" enabled in terminal settings.
   *
   * @example
   * ```ts
   * import { parseRedirectUrl } from "@hypay/typescript-sdk";
   *
   * const successParams = parseRedirectUrl(req.url);
   * const result = await client.verify(successParams);
   *
   * if (result.verified) {
   *   // Transaction is legitimate — process the order
   * } else {
   *   // Verification failed — do not process
   * }
   * ```
   */
  async verify(params: VerifyParams): Promise<VerifyResponse> {
    const allParams: Record<string, unknown> = {
      action: "APISign",
      What: "VERIFY",
      KEY: this.apiKey,
      ...this.authParams(),
      ...params,
    };

    const { raw, params: parsed } = await this.request("APISign-VERIFY", allParams);
    return {
      verified: parsed.CCode === "0",
      CCode: parsed.CCode ?? "",
      raw,
      params: parsed,
    };
  }

  /**
   * Convenience method: parse a success page URL and verify it in one call.
   *
   * @example
   * ```ts
   * const result = await client.verifyRedirectUrl(
   *   "https://yoursite.com/success?Id=123&CCode=0&Amount=10&..."
   * );
   * if (result.verified) { /* OK *\/ }
   * ```
   */
  async verifyRedirectUrl(redirectUrl: string): Promise<VerifyResponse> {
    const { parseRedirectUrl } = await import("./helpers");
    const params = parseRedirectUrl(redirectUrl) as unknown as VerifyParams;
    return this.verify(params);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  SOFT PROTOCOL — Server-side transactions
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Execute a server-side transaction using the Soft protocol.
   *
   * Used for:
   * - Token-based charges (after obtaining a token via `getToken()`)
   * - Apple Pay / Google Pay via WalletToken
   * - Direct credit card charges (PCI-compliant environments)
   *
   * Automatically uses POST for WalletToken requests (large payload).
   *
   * @throws {HypayError} When CCode indicates an error
   *
   * @example
   * ```ts
   * // Token-based transaction
   * const result = await client.soft({
   *   CC: "1315872608557940000",
   *   Tmonth: "04",
   *   Tyear: "2025",
   *   Amount: 50,
   *   Info: "Subscription renewal",
   *   UserId: "203269535",
   *   ClientName: "Israel",
   *   Token: true,
   *   MoreData: true,
   *   UTF8: true,
   *   UTF8out: true,
   * });
   * ```
   *
   * @example
   * ```ts
   * // Apple Pay / Google Pay
   * const result = await client.soft({
   *   WalletToken: walletTokenJson,
   *   Amount: 100,
   *   Info: "Purchase",
   *   UserId: "203269535",
   *   ClientName: "Israel",
   * });
   * ```
   */
  async soft(params: SoftParams): Promise<SoftResponse> {
    const allParams: Record<string, unknown> = {
      action: "soft",
      ...this.authParams(),
      ...params,
    };

    // Use POST for WalletToken (large JSON payloads)
    const method = "WalletToken" in params && params.WalletToken ? "POST" : "GET";
    const { raw, params: parsed } = await this.request("soft", allParams, method);

    if (parsed.CCode && !isSuccessCode(parsed.CCode)) {
      throw new HypayError(getErrorMessage(parsed.CCode), parsed.CCode, raw, parsed);
    }

    return {
      Id: parsed.Id ?? "",
      CCode: parsed.CCode ?? "",
      Amount: parsed.Amount ?? "",
      ACode: parsed.ACode ?? "",
      Fild1: parsed.Fild1,
      Fild2: parsed.Fild2,
      Fild3: parsed.Fild3,
      Hesh: parsed.Hesh,
      UID: parsed.UID,
      errMsg: parsed.errMsg,
      raw,
      params: parsed,
    };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  TOKENS — Get and manage tokens
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Obtain a token for a previously completed transaction.
   *
   * The token (19 digits) replaces credit card information for future Soft transactions.
   * The transaction must be in one of these statuses: Approved (0), 600, 700, 800, 998.
   *
   * **Important:** Save the Tokef (card validity) and customer details (UserId, etc.)
   * as they are NOT stored in Hypay servers.
   *
   * The response includes convenience fields `Tmonth` and `Tyear` parsed from `Tokef`.
   *
   * @throws {HypayError} When CCode indicates an error (901, 902, 910, 990)
   *
   * @example
   * ```ts
   * const token = await client.getToken({ TransId: "12788261" });
   *
   * // Save for future charges:
   * // token.Token  = "1315872608557940000"
   * // token.Tmonth = "04"
   * // token.Tyear  = "2025"
   *
   * // Use in a soft transaction:
   * await client.soft({
   *   CC: token.Token,
   *   Tmonth: token.Tmonth,
   *   Tyear: token.Tyear,
   *   Token: true,
   *   Amount: 50,
   *   Info: "Charge via token",
   *   UserId: "203269535",
   *   ClientName: "Israel",
   * });
   * ```
   */
  async getToken(params: GetTokenParams): Promise<GetTokenResponse> {
    const allParams: Record<string, unknown> = {
      action: "getToken",
      ...this.authParams(),
      TransId: params.TransId,
      Fild1: params.Fild1,
      Fild2: params.Fild2,
      Fild3: params.Fild3,
      allowFalse: params.allowFalse,
    };

    const { raw, params: parsed } = await this.request("getToken", allParams);

    if (parsed.CCode && parsed.CCode !== "0") {
      throw new HypayError(getErrorMessage(parsed.CCode), parsed.CCode, raw, parsed);
    }

    // Parse Tokef (YYMM) into Tmonth and Tyear
    let Tmonth = "";
    let Tyear = "";
    if (parsed.Tokef && parsed.Tokef.length === 4) {
      const parsed_tokef = parseTokef(parsed.Tokef);
      Tmonth = parsed_tokef.Tmonth;
      Tyear = parsed_tokef.Tyear;
    }

    return {
      Id: parsed.Id ?? "",
      CCode: parsed.CCode ?? "",
      Token: parsed.Token ?? "",
      Tokef: parsed.Tokef ?? "",
      Tmonth,
      Tyear,
      Fild1: parsed.Fild1,
      Fild2: parsed.Fild2,
      Fild3: parsed.Fild3,
      raw,
      params: parsed,
    };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  TRANSACTION J5 — Charge a J5 reservation
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Charge a J5 (credit line reservation) transaction.
   *
   * When a Pay/Soft request was made with `J5=True` and `MoreData=True`,
   * you can later charge the reserved amount using the UID and ACode from the response.
   *
   * **If charge amount <= original J5 amount:** use this method (soft + additional params).
   * **If charge amount > original J5 amount:** use the regular token flow instead.
   *
   * @param tokenParams - Standard Soft token parameters (CC, Tmonth, Tyear, etc.)
   * @param j5Params - J5-specific parameters (originalUid, originalAmount, AuthNum)
   *
   * @throws {HypayError} When CCode indicates an error
   *
   * @example
   * ```ts
   * const result = await client.chargeJ5(
   *   {
   *     CC: token.Token,
   *     Tmonth: token.Tmonth,
   *     Tyear: token.Tyear,
   *     Token: true,
   *     Amount: 50,
   *     Info: "J5 charge",
   *     UserId: "203269535",
   *     ClientName: "Israel",
   *   },
   *   {
   *     "inputObj.originalUid": originalResponse.UID,
   *     "inputObj.originalAmount": 5000, // 50 ILS in agorot
   *     AuthNum: originalResponse.ACode,
   *     "inputObj.authorizationCodeManpik": 7,
   *   }
   * );
   * ```
   */
  async chargeJ5(tokenParams: SoftTokenParams, j5Params: J5ChargeParams): Promise<SoftResponse> {
    const allParams: Record<string, unknown> = {
      action: "soft",
      ...this.authParams(),
      ...tokenParams,
      ...j5Params,
    };

    const { raw, params: parsed } = await this.request("soft-J5", allParams);

    if (parsed.CCode && !isSuccessCode(parsed.CCode)) {
      throw new HypayError(getErrorMessage(parsed.CCode), parsed.CCode, raw, parsed);
    }

    return {
      Id: parsed.Id ?? "",
      CCode: parsed.CCode ?? "",
      Amount: parsed.Amount ?? "",
      ACode: parsed.ACode ?? "",
      Fild1: parsed.Fild1,
      Fild2: parsed.Fild2,
      Fild3: parsed.Fild3,
      Hesh: parsed.Hesh,
      UID: parsed.UID,
      errMsg: parsed.errMsg,
      raw,
      params: parsed,
    };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  POSTPONE — Commit delayed transactions
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Commit a postponed transaction (CCode 800).
   *
   * Postponed transactions should be committed within 72 hours.
   * If not committed, leave at status 800 (do not cancel).
   *
   * @throws {HypayError} When CCode indicates an error (250 = doesn't exist / already committed)
   *
   * @example
   * ```ts
   * const result = await client.commitTransaction({
   *   TransId: "5343635",
   *   SendHesh: true,
   *   heshDesc: "Payment for order 1234",
   *   UTF8: true,
   *   UTF8out: true,
   * });
   * console.log(result.HeshASM); // Invoice number
   * ```
   */
  async commitTransaction(params: CommitTransParams): Promise<CommitTransResponse> {
    const allParams: Record<string, unknown> = {
      action: "commitTrans",
      ...this.authParams(),
      ...params,
    };

    const { raw, params: parsed } = await this.request("commitTrans", allParams);

    if (parsed.CCode && parsed.CCode !== "0") {
      throw new HypayError(getErrorMessage(parsed.CCode), parsed.CCode, raw, parsed);
    }

    return {
      Id: parsed.Id ?? "",
      CCode: parsed.CCode ?? "",
      HeshASM: parsed.HeshASM,
      Fild1: parsed.Fild1,
      Fild2: parsed.Fild2,
      Fild3: parsed.Fild3,
      raw,
      params: parsed,
    };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  CANCEL — Cancel a transaction
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Cancel a transaction.
   *
   * **Rules:**
   * - Only on the same day, before 23:20 (before SHVA deposit)
   * - Cancelled transactions CANNOT be restored
   * - No cost to the business (transaction won't be presented to credit card companies)
   * - If invoice module is active, a credit memo will be issued
   *
   * @throws {HypayError} When CCode indicates an error (920 = doesn't exist / already committed)
   *
   * @example
   * ```ts
   * const result = await client.cancelTransaction({ TransId: "5890796" });
   * console.log(result.CCode); // "0" = success
   * ```
   */
  async cancelTransaction(params: CancelTransParams): Promise<CancelTransResponse> {
    const allParams: Record<string, unknown> = {
      action: "CancelTrans",
      ...this.authParams(),
      TransId: params.TransId,
    };

    const { raw, params: parsed } = await this.request("CancelTrans", allParams);

    if (parsed.CCode && parsed.CCode !== "0") {
      throw new HypayError(getErrorMessage(parsed.CCode), parsed.CCode, raw, parsed);
    }

    return {
      TransId: parsed.TransId ?? "",
      CCode: parsed.CCode ?? "",
      Hesh: parsed.Hesh,
      raw,
      params: parsed,
    };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  REFUND — Refund transactions
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Refund a transaction by its original transaction ID (zikoyAPI).
   *
   * **Rules:**
   * - Refund amount must not exceed the original transaction amount
   * - Can be done at any stage, even after 23:00
   * - A credit refund is like a new deal for the credit card company
   * - Does NOT require a token or the secret refund password
   *
   * @throws {HypayError} When CCode indicates an error (33 = amount exceeds original)
   *
   * @example
   * ```ts
   * const result = await client.refund({
   *   TransId: "12290620",
   *   Amount: 10,
   *   Tash: 1,
   *   SendHesh: true,
   *   UTF8: true,
   *   UTF8out: true,
   * });
   * console.log(`Refund ID: ${result.Id}`);
   * ```
   */
  async refund(params: RefundParams): Promise<RefundResponse> {
    const allParams: Record<string, unknown> = {
      action: "zikoyAPI",
      ...this.authParams(),
      ...params,
    };

    const { raw, params: parsed } = await this.request("zikoyAPI", allParams);

    if (parsed.CCode && parsed.CCode !== "0") {
      throw new HypayError(getErrorMessage(parsed.CCode), parsed.CCode, raw, parsed);
    }

    return {
      Id: parsed.Id ?? "",
      CCode: parsed.CCode ?? "",
      ACode: parsed.ACode,
      HeshASM: parsed.HeshASM,
      raw,
      params: parsed,
    };
  }

  /**
   * Refund a transaction using a token and the secret refund password (PAYout).
   *
   * This uses the Soft protocol with the `zPass` parameter.
   * The refund password is sent to the terminal owner's cell phone and is non-interchangeable.
   *
   * @throws {HypayError} When CCode indicates an error
   *
   * @example
   * ```ts
   * const result = await client.refundByToken({
   *   CC: "6907500685494032346",
   *   Tmonth: "04",
   *   Tyear: "2023",
   *   Amount: 2,
   *   Info: "Refund for order 123",
   *   zPass: "1234",
   *   Token: true,
   *   UserId: "000000000",
   *   ClientName: "Israel",
   *   SendHesh: true,
   *   sendemail: true,
   * });
   * ```
   */
  async refundByToken(params: RefundByTokenParams): Promise<SoftResponse> {
    return this.soft(params as unknown as SoftParams);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  HK MODULE — Standing Orders / Subscriptions
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Create a subscription (HK / standing order) payment page URL.
   *
   * This is a convenience wrapper around `createPaymentPageUrl` with HK-specific params.
   *
   * @example
   * ```ts
   * const url = await client.createSubscriptionUrl({
   *   Info: "Monthly subscription",
   *   Amount: 120,
   *   HK: true,
   *   Tash: 999,              // Unlimited payments
   *   freq: 1,                 // Monthly
   *   FirstDate: "2025-06-01",
   *   OnlyOnApprove: true,
   *   UserId: "203269535",
   *   ClientName: "Israel",
   *   email: "customer@example.com",
   *   Coin: Coin.ILS,
   *   UTF8: true,
   *   UTF8out: true,
   *   Sign: true,
   *   MoreData: true,
   * });
   * ```
   */
  async createSubscriptionUrl(params: PayPageSubscriptionParams): Promise<string> {
    return this.createPaymentPageUrl(params);
  }

  /**
   * Create a subscription with an initial transaction of a different amount.
   *
   * @example
   * ```ts
   * const url = await client.createSubscriptionWithInitialPayment({
   *   Info: "Plan with setup fee",
   *   Amount: 120,               // Monthly amount
   *   HK: true,
   *   Tash: 999,
   *   freq: 1,
   *   TashFirstPayment: 50,      // Setup fee
   *   FirstPaymentTash: 3,       // Charge setup fee for 3 months
   *   FixTash: true,
   *   OnlyOnApprove: true,
   *   UserId: "203269535",
   *   ClientName: "Israel",
   *   Coin: Coin.ILS,
   *   UTF8: true,
   *   UTF8out: true,
   *   Sign: true,
   *   MoreData: true,
   * });
   * ```
   */
  async createSubscriptionWithInitialPayment(params: PayPageSubscriptionParams): Promise<string> {
    return this.createPaymentPageUrl(params);
  }

  /**
   * Change the status of a standing order (HK) agreement.
   *
   * @throws {HypayError} When CCode indicates an error (905 = wrong param, 906 = not found)
   *
   * @example
   * ```ts
   * // Terminate
   * await client.updateHKStatus({
   *   HKId: "64239",
   *   NewStat: HKNewStatus.Terminate,
   * });
   *
   * // Reactivate
   * await client.updateHKStatus({
   *   HKId: "64239",
   *   NewStat: HKNewStatus.Activate,
   * });
   * ```
   */
  async updateHKStatus(params: HKStatusParams): Promise<HKStatusResponse> {
    const allParams: Record<string, unknown> = {
      action: "HKStatus",
      ...this.authParams(),
      HKId: params.HKId,
      NewStat: params.NewStat,
    };

    const { raw, params: parsed } = await this.request("HKStatus", allParams);

    if (parsed.CCode && parsed.CCode !== "0") {
      throw new HypayError(getErrorMessage(parsed.CCode), parsed.CCode, raw, parsed);
    }

    return {
      HKId: parsed.HKId ?? "",
      CCode: parsed.CCode ?? "",
      raw,
      params: parsed,
    };
  }

  /**
   * Terminate a standing order agreement. Shorthand for `updateHKStatus`.
   */
  async terminateSubscription(hkId: string): Promise<HKStatusResponse> {
    return this.updateHKStatus({ HKId: hkId, NewStat: 1 });
  }

  /**
   * Activate a standing order agreement. Shorthand for `updateHKStatus`.
   */
  async activateSubscription(hkId: string): Promise<HKStatusResponse> {
    return this.updateHKStatus({ HKId: hkId, NewStat: 2 });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  EZCOUNT INVOICES — Print and manage invoices
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Generate a signed URL for printing/viewing an EzCount invoice.
   *
   * Uses a two-step process:
   * 1. Sign the request with APISign (What=SIGN, ACTION=PrintHesh)
   * 2. Build the final URL from the signed response
   *
   * **Note:** `ACTION=PrintHesh` is uppercase, `action=APISign` is lowercase.
   *
   * @example
   * ```ts
   * const url = await client.getInvoiceUrl({
   *   TransId: "55373520",
   *   type: "EZCOUNT",
   * });
   * // Redirect user or fetch the invoice PDF
   * ```
   */
  async getInvoiceUrl(params: PrintInvoiceParams): Promise<string> {
    const signParams: Record<string, unknown> = {
      action: "APISign",
      What: "SIGN",
      Masof: this.masof,
      KEY: this.apiKey,
      PassP: this.passP,
      ACTION: "PrintHesh",
      type: params.type,
    };

    if (params.TransId) signParams.TransId = params.TransId;
    if (params.asm) signParams.asm = params.asm;
    if (params.HeshORCopy !== undefined) signParams.HeshORCopy = params.HeshORCopy;

    const { raw } = await this.request("PrintHesh-SIGN", signParams);
    return `${this.baseUrl}?${raw}`;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  OFFLINE INVOICES — Cash, Check, Multi
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Create an invoice for an offline transaction (Cash, Check, or Multi-check).
   *
   * Uses the Soft protocol with the `TransType` parameter.
   *
   * @throws {HypayError} When CCode indicates an error
   *
   * @example
   * ```ts
   * // Cash invoice
   * const result = await client.createOfflineInvoice({
   *   TransType: "Cash",
   *   Info: "Cash payment",
   *   Amount: 200,
   *   UserId: "203269535",
   *   ClientName: "Israel",
   *   email: "customer@example.com",
   *   Pritim: true,
   *   heshDesc: "[001~Product A~2~50][002~Product B~1~100]",
   *   SendHesh: true,
   *   UTF8: true,
   *   UTF8out: true,
   * });
   * ```
   *
   * @example
   * ```ts
   * // Check invoice
   * const result = await client.createOfflineInvoice({
   *   TransType: "Check",
   *   Info: "Check payment",
   *   Amount: 200,
   *   Bank: "10",
   *   Snif: "912",
   *   PAN: "1234456",
   *   CheckNum: "11111111",
   *   Date: "20250211",
   *   UserId: "203269535",
   *   ClientName: "Israel",
   *   SendHesh: true,
   *   UTF8: true,
   *   UTF8out: true,
   * });
   * ```
   */
  async createOfflineInvoice(params: OfflineInvoiceParams): Promise<SoftResponse> {
    const allParams: Record<string, unknown> = {
      action: "soft",
      ...this.authParams(),
      ...params,
    };

    const { raw, params: parsed } = await this.request("soft-offline", allParams);

    if (parsed.CCode && !isSuccessCode(parsed.CCode)) {
      throw new HypayError(getErrorMessage(parsed.CCode), parsed.CCode, raw, parsed);
    }

    return {
      Id: parsed.Id ?? "",
      CCode: parsed.CCode ?? "",
      Amount: parsed.Amount ?? "",
      ACode: parsed.ACode ?? "",
      Fild1: parsed.Fild1,
      Fild2: parsed.Fild2,
      Fild3: parsed.Fild3,
      Hesh: parsed.Hesh,
      UID: parsed.UID,
      errMsg: parsed.errMsg,
      raw,
      params: parsed,
    };
  }
}
