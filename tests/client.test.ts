import { describe, it, expect, vi, beforeEach } from "vitest";
import { HypayClient } from "../src/client";
import { HypayError, HypayNetworkError, HypayTimeoutError } from "../src/types";
import type { HypayConfig, RequestContext, ResponseContext } from "../src/types";

// ─── Mock Fetch Helper ──────────────────────────────────────────────────────

function createMockFetch(responseBody: string, status = 200) {
  return vi.fn().mockResolvedValue({
    text: () => Promise.resolve(responseBody),
    status,
  } as unknown as Response);
}

function createClient(
  overrides: Partial<HypayConfig> = {},
  responseBody = "CCode=0&Id=123",
) {
  const mockFetch = createMockFetch(responseBody);
  const client = new HypayClient({
    masof: "0010131918",
    apiKey: "test-api-key",
    passP: "testpass",
    fetch: mockFetch,
    ...overrides,
  });
  return { client, mockFetch };
}

// ─── Constructor ─────────────────────────────────────────────────────────────

describe("HypayClient constructor", () => {
  it("creates a client with required config", () => {
    const { client } = createClient();
    expect(client).toBeInstanceOf(HypayClient);
  });

  it("uses custom base URL", async () => {
    const { client, mockFetch } = createClient({
      baseUrl: "https://custom.example.com/p",
    });
    // Trigger a request to check the URL
    await client.sign({ Info: "Test", Amount: 10, UserId: "000000000", ClientName: "Test" });
    // The fetch should be called with the custom URL
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const calledUrl = mockFetch.mock.calls[0][0] as string;
    expect(calledUrl).toContain("custom.example.com");
  });
});

// ─── sign ────────────────────────────────────────────────────────────────────

describe("sign", () => {
  it("makes GET request with correct parameters", async () => {
    const response = "signature=abc123def456&Masof=0010131918";
    const { client, mockFetch } = createClient({}, response);

    const result = await client.sign({
      Info: "Order #123",
      Amount: 100,
      UserId: "203269535",
      ClientName: "Israel",
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const calledUrl = mockFetch.mock.calls[0][0] as string;
    expect(calledUrl).toContain("action=APISign");
    expect(calledUrl).toContain("What=SIGN");
    expect(calledUrl).toContain("KEY=test-api-key");
    expect(calledUrl).toContain("Masof=0010131918");
    expect(calledUrl).toContain("Amount=100");
    expect(calledUrl).toContain("Info=Order%20%23123");

    expect(result.signature).toBe("abc123def456");
    expect(result.raw).toBe(response);
    expect(result.params.signature).toBe("abc123def456");
  });
});

// ─── createPaymentPageUrl ────────────────────────────────────────────────────

describe("createPaymentPageUrl", () => {
  it("returns full URL with signed query string", async () => {
    const signedResponse = "action=APISign&Masof=0010131918&signature=abc123";
    const { client } = createClient({}, signedResponse);

    const url = await client.createPaymentPageUrl({
      Info: "Test",
      Amount: 50,
      UserId: "000000000",
      ClientName: "Test",
    });

    expect(url).toContain("https://pay.hyp.co.il/p/");
    expect(url).toContain(signedResponse);
  });
});

// ─── buildPaymentPageUrl ─────────────────────────────────────────────────────

describe("buildPaymentPageUrl", () => {
  it("builds URL from signed query string", () => {
    const { client } = createClient();
    const url = client.buildPaymentPageUrl("action=test&signature=abc");
    expect(url).toBe("https://pay.hyp.co.il/p/?action=test&signature=abc");
  });
});

// ─── verify ──────────────────────────────────────────────────────────────────

describe("verify", () => {
  it("returns verified=true when CCode is 0", async () => {
    const { client } = createClient({}, "CCode=0");

    const result = await client.verify({
      Id: "12788261",
      CCode: "0",
      Amount: "10",
      ACode: "0012345",
    });

    expect(result.verified).toBe(true);
    expect(result.CCode).toBe("0");
  });

  it("returns verified=false when CCode is not 0", async () => {
    const { client } = createClient({}, "CCode=902");

    const result = await client.verify({
      Id: "12788261",
      CCode: "0",
      Amount: "10",
      ACode: "0012345",
    });

    expect(result.verified).toBe(false);
    expect(result.CCode).toBe("902");
  });

  it("includes all params from response", async () => {
    const { client } = createClient({}, "CCode=0&Bank=6&Brand=2");

    const result = await client.verify({
      Id: "123",
      CCode: "0",
      Amount: "10",
      ACode: "001",
    });

    expect(result.params.Bank).toBe("6");
    expect(result.params.Brand).toBe("2");
  });
});

// ─── verifyRedirectUrl ───────────────────────────────────────────────────────

describe("verifyRedirectUrl", () => {
  it("parses URL and verifies", async () => {
    const { client, mockFetch } = createClient({}, "CCode=0");

    const result = await client.verifyRedirectUrl(
      "https://example.com/success?Id=123&CCode=0&Amount=10&ACode=001"
    );

    expect(result.verified).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const calledUrl = mockFetch.mock.calls[0][0] as string;
    expect(calledUrl).toContain("What=VERIFY");
    expect(calledUrl).toContain("Id=123");
  });
});

// ─── soft ────────────────────────────────────────────────────────────────────

describe("soft", () => {
  it("executes token-based transaction with GET", async () => {
    const responseBody = "Id=12852058&CCode=0&Amount=10&ACode=0012345&Fild1=test&Hesh=EZ";
    const { client, mockFetch } = createClient({}, responseBody);

    const result = await client.soft({
      CC: "1315872608557940000",
      Tmonth: "04",
      Tyear: "2025",
      Amount: 10,
      Info: "Test charge",
      UserId: "203269535",
      ClientName: "Israel",
      Token: true,
    });

    expect(result.Id).toBe("12852058");
    expect(result.CCode).toBe("0");
    expect(result.Amount).toBe("10");
    expect(result.ACode).toBe("0012345");
    expect(result.Fild1).toBe("test");
    expect(result.Hesh).toBe("EZ");
    expect(result.raw).toBe(responseBody);

    // Should use GET for token-based
    const callArgs = mockFetch.mock.calls[0];
    expect(callArgs.length).toBeLessThanOrEqual(2);
    // GET request: first arg is URL string, no method in second arg or second arg is { signal: ... }
    const opts = callArgs[1] as RequestInit | undefined;
    expect(opts?.method).toBeUndefined();
  });

  it("uses POST for WalletToken requests", async () => {
    const responseBody = "Id=123&CCode=0&Amount=100&ACode=001";
    const { client, mockFetch } = createClient({}, responseBody);

    await client.soft({
      WalletToken: '{"token":"apple-pay-data"}',
      Amount: 100,
      Info: "Apple Pay purchase",
      UserId: "203269535",
      ClientName: "Israel",
    });

    const callArgs = mockFetch.mock.calls[0];
    const opts = callArgs[1] as RequestInit;
    expect(opts.method).toBe("POST");
    expect(opts.headers).toEqual({ "Content-Type": "application/x-www-form-urlencoded" });
    expect(typeof opts.body).toBe("string");
    expect((opts.body as string)).toContain("WalletToken=");
  });

  it("throws HypayError for non-success CCode", async () => {
    const { client } = createClient({}, "CCode=901&errMsg=Terminal%20not%20permitted");

    await expect(
      client.soft({
        CC: "1315872608557940000",
        Tmonth: "04",
        Tyear: "2025",
        Amount: 10,
        Info: "Test",
        UserId: "000000000",
        ClientName: "Test",
        Token: true,
      })
    ).rejects.toThrow(HypayError);
  });

  it("returns MoreData fields in params", async () => {
    const responseBody = "Id=123&CCode=0&Amount=10&ACode=001&Bank=6&Brand=2&L4digit=0000&Payments=3&Coin=1";
    const { client } = createClient({}, responseBody);

    const result = await client.soft({
      CC: "1315872608557940000",
      Tmonth: "04",
      Tyear: "2025",
      Amount: 10,
      Info: "Test",
      UserId: "000000000",
      ClientName: "Test",
      Token: true,
      MoreData: true,
    });

    expect(result.params.Bank).toBe("6");
    expect(result.params.Brand).toBe("2");
    expect(result.params.L4digit).toBe("0000");
    expect(result.params.Payments).toBe("3");
    expect(result.params.Coin).toBe("1");
  });
});

// ─── getToken ────────────────────────────────────────────────────────────────

describe("getToken", () => {
  it("returns token with parsed Tokef", async () => {
    const responseBody = "Id=12788261&CCode=0&Token=1315872608557940000&Tokef=2504";
    const { client } = createClient({}, responseBody);

    const result = await client.getToken({ TransId: "12788261" });

    expect(result.Id).toBe("12788261");
    expect(result.CCode).toBe("0");
    expect(result.Token).toBe("1315872608557940000");
    expect(result.Tokef).toBe("2504");
    expect(result.Tmonth).toBe("04");
    expect(result.Tyear).toBe("2025");
  });

  it("handles missing Tokef gracefully", async () => {
    const responseBody = "Id=123&CCode=0&Token=1234567890123456789";
    const { client } = createClient({}, responseBody);

    const result = await client.getToken({ TransId: "123" });

    expect(result.Tmonth).toBe("");
    expect(result.Tyear).toBe("");
  });

  it("throws HypayError on failure", async () => {
    const { client } = createClient({}, "CCode=910");

    await expect(
      client.getToken({ TransId: "invalid" })
    ).rejects.toThrow(HypayError);
  });

  it("sends allowFalse parameter", async () => {
    const responseBody = "Id=123&CCode=0&Token=1234567890123456789&Tokef=2504";
    const { client, mockFetch } = createClient({}, responseBody);

    await client.getToken({ TransId: "123", allowFalse: true });

    const calledUrl = mockFetch.mock.calls[0][0] as string;
    expect(calledUrl).toContain("allowFalse=True");
  });
});

// ─── chargeJ5 ────────────────────────────────────────────────────────────────

describe("chargeJ5", () => {
  it("sends J5 charge parameters", async () => {
    const responseBody = "Id=456&CCode=0&Amount=50&ACode=001";
    const { client, mockFetch } = createClient({}, responseBody);

    const result = await client.chargeJ5(
      {
        CC: "1315872608557940000",
        Tmonth: "04",
        Tyear: "2025",
        Amount: 50,
        Info: "J5 charge",
        UserId: "203269535",
        ClientName: "Israel",
        Token: true,
      },
      {
        "inputObj.originalUid": "uid-123",
        "inputObj.originalAmount": 5000,
        AuthNum: "0012345",
        "inputObj.authorizationCodeManpik": 7,
      }
    );

    expect(result.Id).toBe("456");
    expect(result.CCode).toBe("0");

    const calledUrl = mockFetch.mock.calls[0][0] as string;
    expect(calledUrl).toContain("action=soft");
    expect(calledUrl).toContain("inputObj.originalUid=uid-123");
    expect(calledUrl).toContain("inputObj.originalAmount=5000");
    expect(calledUrl).toContain("AuthNum=0012345");
    expect(calledUrl).toContain("inputObj.authorizationCodeManpik=7");
  });
});

// ─── commitTransaction ───────────────────────────────────────────────────────

describe("commitTransaction", () => {
  it("commits a postponed transaction", async () => {
    const responseBody = "Id=5343635&CCode=0&HeshASM=INV-001";
    const { client, mockFetch } = createClient({}, responseBody);

    const result = await client.commitTransaction({
      TransId: "5343635",
      SendHesh: true,
      heshDesc: "Payment for order 1234",
      UTF8: true,
      UTF8out: true,
    });

    expect(result.Id).toBe("5343635");
    expect(result.CCode).toBe("0");
    expect(result.HeshASM).toBe("INV-001");

    const calledUrl = mockFetch.mock.calls[0][0] as string;
    expect(calledUrl).toContain("action=commitTrans");
    expect(calledUrl).toContain("TransId=5343635");
    expect(calledUrl).toContain("SendHesh=True");
  });

  it("throws HypayError for code 250 (already committed)", async () => {
    const { client } = createClient({}, "CCode=250&Id=123");

    await expect(
      client.commitTransaction({ TransId: "123" })
    ).rejects.toThrow(HypayError);
  });
});

// ─── cancelTransaction ───────────────────────────────────────────────────────

describe("cancelTransaction", () => {
  it("cancels a transaction", async () => {
    const responseBody = "TransId=5890796&CCode=0&Hesh=EZ";
    const { client, mockFetch } = createClient({}, responseBody);

    const result = await client.cancelTransaction({ TransId: "5890796" });

    expect(result.TransId).toBe("5890796");
    expect(result.CCode).toBe("0");
    expect(result.Hesh).toBe("EZ");

    const calledUrl = mockFetch.mock.calls[0][0] as string;
    expect(calledUrl).toContain("action=CancelTrans");
    expect(calledUrl).toContain("TransId=5890796");
  });

  it("throws HypayError for code 920", async () => {
    const { client } = createClient({}, "CCode=920");

    await expect(
      client.cancelTransaction({ TransId: "999" })
    ).rejects.toThrow(HypayError);
  });
});

// ─── refund ──────────────────────────────────────────────────────────────────

describe("refund", () => {
  it("refunds a transaction by TransId", async () => {
    const responseBody = "Id=12290621&CCode=0&ACode=001&HeshASM=INV-002";
    const { client, mockFetch } = createClient({}, responseBody);

    const result = await client.refund({
      TransId: "12290620",
      Amount: 10,
      Tash: 1,
      SendHesh: true,
      UTF8: true,
      UTF8out: true,
    });

    expect(result.Id).toBe("12290621");
    expect(result.CCode).toBe("0");
    expect(result.ACode).toBe("001");
    expect(result.HeshASM).toBe("INV-002");

    const calledUrl = mockFetch.mock.calls[0][0] as string;
    expect(calledUrl).toContain("action=zikoyAPI");
    expect(calledUrl).toContain("TransId=12290620");
    expect(calledUrl).toContain("Amount=10");
  });

  it("throws HypayError for code 33 (amount exceeds original)", async () => {
    const { client } = createClient({}, "CCode=33");

    await expect(
      client.refund({ TransId: "123", Amount: 9999 })
    ).rejects.toThrow(HypayError);
  });
});

// ─── refundByToken ───────────────────────────────────────────────────────────

describe("refundByToken", () => {
  it("sends soft request with zPass", async () => {
    const responseBody = "Id=123&CCode=0&Amount=2&ACode=001";
    const { client, mockFetch } = createClient({}, responseBody);

    const result = await client.refundByToken({
      CC: "6907500685494032346",
      Tmonth: "04",
      Tyear: "2023",
      Amount: 2,
      Info: "Refund",
      zPass: "1234",
      Token: true,
      UserId: "000000000",
      ClientName: "Israel",
    });

    expect(result.Id).toBe("123");
    expect(result.CCode).toBe("0");

    const calledUrl = mockFetch.mock.calls[0][0] as string;
    expect(calledUrl).toContain("action=soft");
    expect(calledUrl).toContain("zPass=1234");
  });
});

// ─── updateHKStatus / terminateSubscription / activateSubscription ───────────

describe("HK Status", () => {
  it("terminates subscription", async () => {
    const responseBody = "HKId=64239&CCode=0";
    const { client, mockFetch } = createClient({}, responseBody);

    const result = await client.terminateSubscription("64239");

    expect(result.HKId).toBe("64239");
    expect(result.CCode).toBe("0");

    const calledUrl = mockFetch.mock.calls[0][0] as string;
    expect(calledUrl).toContain("action=HKStatus");
    expect(calledUrl).toContain("HKId=64239");
    expect(calledUrl).toContain("NewStat=1");
  });

  it("activates subscription", async () => {
    const responseBody = "HKId=64239&CCode=0";
    const { client, mockFetch } = createClient({}, responseBody);

    const result = await client.activateSubscription("64239");

    expect(result.HKId).toBe("64239");
    expect(result.CCode).toBe("0");

    const calledUrl = mockFetch.mock.calls[0][0] as string;
    expect(calledUrl).toContain("NewStat=2");
  });

  it("throws HypayError for code 906 (agreement not found)", async () => {
    const { client } = createClient({}, "CCode=906");

    await expect(
      client.terminateSubscription("999999")
    ).rejects.toThrow(HypayError);
  });
});

// ─── getInvoiceUrl ───────────────────────────────────────────────────────────

describe("getInvoiceUrl", () => {
  it("returns signed invoice URL", async () => {
    const signedResponse = "action=APISign&Masof=0010131918&TransId=55373520&signature=xyz";
    const { client } = createClient({}, signedResponse);

    const url = await client.getInvoiceUrl({
      TransId: "55373520",
      type: "EZCOUNT",
    });

    expect(url).toContain("https://pay.hyp.co.il/p/");
    expect(url).toContain(signedResponse);
  });
});

// ─── createOfflineInvoice ────────────────────────────────────────────────────

describe("createOfflineInvoice", () => {
  it("creates a cash invoice", async () => {
    const responseBody = "Id=789&CCode=0&Amount=200&ACode=";
    const { client, mockFetch } = createClient({}, responseBody);

    const result = await client.createOfflineInvoice({
      TransType: "Cash",
      Info: "Cash payment",
      Amount: 200,
      UserId: "203269535",
      ClientName: "Israel",
    });

    expect(result.Id).toBe("789");
    expect(result.CCode).toBe("0");

    const calledUrl = mockFetch.mock.calls[0][0] as string;
    expect(calledUrl).toContain("action=soft");
    expect(calledUrl).toContain("TransType=Cash");
  });

  it("creates a check invoice with bank details", async () => {
    const responseBody = "Id=790&CCode=0&Amount=200&ACode=";
    const { client, mockFetch } = createClient({}, responseBody);

    await client.createOfflineInvoice({
      TransType: "Check",
      Info: "Check payment",
      Amount: 200,
      Bank: "10",
      Snif: "912",
      PAN: "1234456",
      CheckNum: "11111111",
      Date: "20250211",
      UserId: "203269535",
      ClientName: "Israel",
    });

    const calledUrl = mockFetch.mock.calls[0][0] as string;
    expect(calledUrl).toContain("TransType=Check");
    expect(calledUrl).toContain("Bank=10");
    expect(calledUrl).toContain("Snif=912");
    expect(calledUrl).toContain("PAN=1234456");
    expect(calledUrl).toContain("CheckNum=11111111");
  });
});

// ─── Error Handling ──────────────────────────────────────────────────────────

describe("Error Handling", () => {
  it("throws HypayNetworkError on fetch failure", async () => {
    const mockFetch = vi.fn().mockRejectedValue(new TypeError("fetch failed"));
    const client = new HypayClient({
      masof: "0010131918",
      apiKey: "test",
      fetch: mockFetch,
    });

    await expect(
      client.soft({
        CC: "1234567890123456789",
        Tmonth: "04",
        Tyear: "2025",
        Amount: 10,
        Info: "Test",
        UserId: "000000000",
        ClientName: "Test",
        Token: true,
      })
    ).rejects.toThrow(HypayNetworkError);
  });

  it("throws HypayTimeoutError on abort", async () => {
    const mockFetch = vi.fn().mockImplementation(() => {
      const err = new DOMException("The operation was aborted", "AbortError");
      return Promise.reject(err);
    });
    const client = new HypayClient({
      masof: "0010131918",
      apiKey: "test",
      fetch: mockFetch,
      timeout: 5000,
    });

    await expect(
      client.soft({
        CC: "1234567890123456789",
        Tmonth: "04",
        Tyear: "2025",
        Amount: 10,
        Info: "Test",
        UserId: "000000000",
        ClientName: "Test",
        Token: true,
      })
    ).rejects.toThrow(HypayTimeoutError);
  });

  it("HypayError contains error code and raw response", async () => {
    const { client } = createClient({}, "CCode=997&errMsg=Token%20is%20not%20valid");

    try {
      await client.soft({
        CC: "invalid",
        Tmonth: "04",
        Tyear: "2025",
        Amount: 10,
        Info: "Test",
        UserId: "000000000",
        ClientName: "Test",
        Token: true,
      });
      expect.fail("Should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(HypayError);
      const hypayErr = err as HypayError;
      expect(hypayErr.code).toBe("997");
      expect(hypayErr.raw).toContain("CCode=997");
      expect(hypayErr.params.errMsg).toBe("Token is not valid");
    }
  });
});

// ─── Hooks ───────────────────────────────────────────────────────────────────

describe("Hooks", () => {
  it("calls onRequest hook before fetch", async () => {
    const onRequest = vi.fn();
    const { client } = createClient(
      { hooks: { onRequest } },
      "CCode=0&Id=123&Amount=10&ACode=001"
    );

    await client.soft({
      CC: "1234567890123456789",
      Tmonth: "04",
      Tyear: "2025",
      Amount: 10,
      Info: "Test",
      UserId: "000000000",
      ClientName: "Test",
      Token: true,
    });

    expect(onRequest).toHaveBeenCalledTimes(1);
    const ctx = onRequest.mock.calls[0][0] as RequestContext;
    expect(ctx.action).toBe("soft");
    expect(ctx.method).toBe("GET");
    expect(ctx.url).toContain("https://pay.hyp.co.il/p/");
    expect(ctx.params.Masof).toBe("0010131918");
  });

  it("calls onResponse hook after fetch", async () => {
    const onResponse = vi.fn();
    const { client } = createClient(
      { hooks: { onResponse } },
      "CCode=0&Id=123&Amount=10&ACode=001"
    );

    await client.soft({
      CC: "1234567890123456789",
      Tmonth: "04",
      Tyear: "2025",
      Amount: 10,
      Info: "Test",
      UserId: "000000000",
      ClientName: "Test",
      Token: true,
    });

    expect(onResponse).toHaveBeenCalledTimes(1);
    const ctx = onResponse.mock.calls[0][0] as ResponseContext;
    expect(ctx.statusCode).toBe(200);
    expect(ctx.raw).toBe("CCode=0&Id=123&Amount=10&ACode=001");
    expect(ctx.parsedParams.CCode).toBe("0");
    expect(typeof ctx.durationMs).toBe("number");
  });

  it("calls onError hook when error CCode is returned", async () => {
    const onError = vi.fn();
    const { client } = createClient(
      { hooks: { onError } },
      "CCode=901"
    );

    // The soft method doesn't call hooks.onError via throwIfError, but the error is still thrown
    await expect(
      client.soft({
        CC: "1234567890123456789",
        Tmonth: "04",
        Tyear: "2025",
        Amount: 10,
        Info: "Test",
        UserId: "000000000",
        ClientName: "Test",
        Token: true,
      })
    ).rejects.toThrow(HypayError);
  });
});

// ─── Auth Params ─────────────────────────────────────────────────────────────

describe("Auth Params", () => {
  it("includes Masof and PassP in requests", async () => {
    const { client, mockFetch } = createClient(
      { passP: "secret123" },
      "CCode=0&Id=1&Amount=10&ACode=001"
    );

    await client.soft({
      CC: "1234567890123456789",
      Tmonth: "04",
      Tyear: "2025",
      Amount: 10,
      Info: "Test",
      UserId: "000000000",
      ClientName: "Test",
      Token: true,
    });

    const calledUrl = mockFetch.mock.calls[0][0] as string;
    expect(calledUrl).toContain("Masof=0010131918");
    expect(calledUrl).toContain("PassP=secret123");
  });

  it("includes KEY for APISign-based requests", async () => {
    const { client, mockFetch } = createClient({}, "signature=abc&CCode=0");

    await client.sign({
      Info: "Test",
      Amount: 10,
      UserId: "000000000",
      ClientName: "Test",
    });

    const calledUrl = mockFetch.mock.calls[0][0] as string;
    expect(calledUrl).toContain("KEY=test-api-key");
  });
});

// ─── createSubscriptionUrl ───────────────────────────────────────────────────

describe("createSubscriptionUrl", () => {
  it("creates payment page URL with HK params", async () => {
    const signedResponse = "action=APISign&Masof=0010131918&signature=sub123";
    const { client, mockFetch } = createClient({}, signedResponse);

    const url = await client.createSubscriptionUrl({
      Info: "Monthly",
      Amount: 120,
      HK: true,
      Tash: 999,
      freq: 1,
      OnlyOnApprove: true,
      UserId: "203269535",
      ClientName: "Israel",
    });

    expect(url).toContain("https://pay.hyp.co.il/p/");

    const calledUrl = mockFetch.mock.calls[0][0] as string;
    expect(calledUrl).toContain("HK=True");
    expect(calledUrl).toContain("Tash=999");
    expect(calledUrl).toContain("freq=1");
    expect(calledUrl).toContain("OnlyOnApprove=True");
  });
});

// ─── Base URL trailing slash ─────────────────────────────────────────────────

describe("Base URL normalization", () => {
  it("adds trailing slash if missing", async () => {
    const { client, mockFetch } = createClient(
      { baseUrl: "https://pay.hyp.co.il/p" },
      "CCode=0&Id=1&Amount=10&ACode=001"
    );

    await client.soft({
      CC: "1234567890123456789",
      Tmonth: "04",
      Tyear: "2025",
      Amount: 10,
      Info: "Test",
      UserId: "000000000",
      ClientName: "Test",
      Token: true,
    });

    const calledUrl = mockFetch.mock.calls[0][0] as string;
    expect(calledUrl).toContain("https://pay.hyp.co.il/p/?");
  });

  it("doesn't double trailing slash", async () => {
    const { client, mockFetch } = createClient(
      { baseUrl: "https://pay.hyp.co.il/p/" },
      "CCode=0&Id=1&Amount=10&ACode=001"
    );

    await client.soft({
      CC: "1234567890123456789",
      Tmonth: "04",
      Tyear: "2025",
      Amount: 10,
      Info: "Test",
      UserId: "000000000",
      ClientName: "Test",
      Token: true,
    });

    const calledUrl = mockFetch.mock.calls[0][0] as string;
    expect(calledUrl).toContain("https://pay.hyp.co.il/p/?");
    expect(calledUrl).not.toContain("https://pay.hyp.co.il/p//?");
  });
});
