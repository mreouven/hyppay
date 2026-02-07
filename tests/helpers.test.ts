import { describe, it, expect } from "vitest";
import {
  parseQueryString,
  toQueryString,
  serializeParams,
  parseRedirectUrl,
  parsePaymentPageResponse,
  parseTokef,
  buildItemsString,
  calculateItemsTotal,
  isValidMasof,
  isTestMasof,
  isValidToken,
  isValidEmail,
  isValidIsraeliId,
} from "../src/helpers";

// ─── parseQueryString ────────────────────────────────────────────────────────

describe("parseQueryString", () => {
  it("parses a simple query string", () => {
    expect(parseQueryString("a=1&b=2")).toEqual({ a: "1", b: "2" });
  });

  it("returns empty object for empty string", () => {
    expect(parseQueryString("")).toEqual({});
  });

  it("returns empty object for whitespace-only string", () => {
    expect(parseQueryString("   ")).toEqual({});
  });

  it("handles keys without values", () => {
    expect(parseQueryString("key")).toEqual({ key: "" });
  });

  it("handles empty value", () => {
    expect(parseQueryString("key=")).toEqual({ key: "" });
  });

  it("handles URL-encoded characters", () => {
    const result = parseQueryString("email=test%40yaad.net&name=Israel%20Israeli");
    expect(result).toEqual({ email: "test@yaad.net", name: "Israel Israeli" });
  });

  it("handles values with equals signs", () => {
    const result = parseQueryString("data=a=b=c");
    expect(result).toEqual({ data: "a=b=c" });
  });

  it("handles real Hypay success page response", () => {
    const qs = "Id=12788261&CCode=0&Amount=10&ACode=0012345&Order=12345678910&Fild1=Israel%20Isareli&Fild2=test%40yaad.net&Fild3=";
    const result = parseQueryString(qs);
    expect(result.Id).toBe("12788261");
    expect(result.CCode).toBe("0");
    expect(result.Amount).toBe("10");
    expect(result.ACode).toBe("0012345");
    expect(result.Order).toBe("12345678910");
    expect(result.Fild1).toBe("Israel Isareli");
    expect(result.Fild2).toBe("test@yaad.net");
    expect(result.Fild3).toBe("");
  });

  it("handles real Hypay soft response", () => {
    const qs = "Id=12852058&CCode=0&Amount=10&ACode=0012345&Fild1=freepram&Fild2=freepram&Fild3=freepram&Hesh=EZ&Bank=6&tashType=&Payments=2";
    const result = parseQueryString(qs);
    expect(result.Id).toBe("12852058");
    expect(result.Hesh).toBe("EZ");
    expect(result.Bank).toBe("6");
    expect(result.Payments).toBe("2");
    expect(result.tashType).toBe("");
  });

  it("trims whitespace from input", () => {
    expect(parseQueryString("  a=1&b=2  ")).toEqual({ a: "1", b: "2" });
  });
});

// ─── toQueryString ───────────────────────────────────────────────────────────

describe("toQueryString", () => {
  it("converts a simple record", () => {
    expect(toQueryString({ a: "1", b: "2" })).toBe("a=1&b=2");
  });

  it("skips undefined values", () => {
    expect(toQueryString({ a: "1", b: undefined, c: "3" })).toBe("a=1&c=3");
  });

  it("encodes special characters", () => {
    expect(toQueryString({ email: "test@yaad.net" })).toBe("email=test%40yaad.net");
  });

  it("handles numbers and booleans", () => {
    expect(toQueryString({ n: 42, b: true })).toBe("n=42&b=true");
  });

  it("handles empty record", () => {
    expect(toQueryString({})).toBe("");
  });
});

// ─── serializeParams ─────────────────────────────────────────────────────────

describe("serializeParams", () => {
  it("converts booleans to True/False strings", () => {
    const result = serializeParams({ a: true, b: false });
    expect(result).toEqual({ a: "True", b: "False" });
  });

  it("passes through strings and numbers", () => {
    const result = serializeParams({ s: "hello", n: 42 });
    expect(result).toEqual({ s: "hello", n: 42 });
  });

  it("filters undefined values", () => {
    const result = serializeParams({ a: "1", b: undefined, c: 3 });
    expect(result).toEqual({ a: "1", c: 3 });
  });

  it("handles mixed types (Hypay API params)", () => {
    const result = serializeParams({
      action: "soft",
      Masof: "0010131918",
      Amount: 100,
      UTF8: true,
      Postpone: false,
      PassP: undefined,
    });
    expect(result).toEqual({
      action: "soft",
      Masof: "0010131918",
      Amount: 100,
      UTF8: "True",
      Postpone: "False",
    });
  });
});

// ─── parseRedirectUrl ────────────────────────────────────────────────────────

describe("parseRedirectUrl", () => {
  it("parses a full redirect URL", () => {
    const url = "https://example.com/success?Id=123&CCode=0&Amount=10";
    const result = parseRedirectUrl(url);
    expect(result).toEqual({ Id: "123", CCode: "0", Amount: "10" });
  });

  it("returns empty object for URL without query string", () => {
    expect(parseRedirectUrl("https://example.com/success")).toEqual({});
  });

  it("handles real Hypay success page URL", () => {
    const url = "https://pay.hyp.co.il/yaadpay/tmp/apitest/yaadsuccesspagedemo.htm?Id=12788261&CCode=0&Amount=10&ACode=0012345&Order=12345678910&Fild1=Israel%20Isareli&Fild2=test%40yaad.net&Fild3=&Sign=13cccf141e2fc2e2dd8d8201a90d58929514d97e00084cb9436cab087f1ba8c6&Bank=6&Payments=1&UserId=203269535&Brand=2&Issuer=2&L4digit=0000&street=levanon%203&city=netanya&zip=42361&cell=098610338&Coin=1&Tmonth=03&Tyear=2023&errMsg=%20(0)&Hesh=EZ";
    const result = parseRedirectUrl(url);
    expect(result.Id).toBe("12788261");
    expect(result.CCode).toBe("0");
    expect(result.Amount).toBe("10");
    expect(result.Sign).toBe("13cccf141e2fc2e2dd8d8201a90d58929514d97e00084cb9436cab087f1ba8c6");
    expect(result.Bank).toBe("6");
    expect(result.L4digit).toBe("0000");
    expect(result.Coin).toBe("1");
    expect(result.errMsg).toBe(" (0)");
  });

  it("handles HK response with HKId", () => {
    const url = "https://pay.hyp.co.il/result?HKId=64238&Id=5334206&CCode=0&Amount=100&ACode=0012345";
    const result = parseRedirectUrl(url);
    expect(result.HKId).toBe("64238");
    expect(result.Id).toBe("5334206");
  });
});

// ─── parsePaymentPageResponse ────────────────────────────────────────────────

describe("parsePaymentPageResponse", () => {
  it("returns typed response from URL", () => {
    const url = "https://example.com/success?Id=123&CCode=0&Amount=10&ACode=0012345&Fild1=John";
    const response = parsePaymentPageResponse(url);
    expect(response.Id).toBe("123");
    expect(response.CCode).toBe("0");
    expect(response.Amount).toBe("10");
    expect(response.ACode).toBe("0012345");
    expect(response.Fild1).toBe("John");
  });
});

// ─── parseTokef ──────────────────────────────────────────────────────────────

describe("parseTokef", () => {
  it("parses YYMM format correctly", () => {
    expect(parseTokef("2504")).toEqual({ Tmonth: "04", Tyear: "2025" });
  });

  it("parses another date", () => {
    expect(parseTokef("3112")).toEqual({ Tmonth: "12", Tyear: "2031" });
  });

  it("parses month 01", () => {
    expect(parseTokef("2301")).toEqual({ Tmonth: "01", Tyear: "2023" });
  });

  it("throws for empty string", () => {
    expect(() => parseTokef("")).toThrow("Invalid Tokef format");
  });

  it("throws for 3-digit string", () => {
    expect(() => parseTokef("250")).toThrow("Invalid Tokef format");
  });

  it("throws for 5-digit string", () => {
    expect(() => parseTokef("25041")).toThrow("Invalid Tokef format");
  });
});

// ─── buildItemsString ────────────────────────────────────────────────────────

describe("buildItemsString", () => {
  it("builds a single item", () => {
    const result = buildItemsString([{ code: "0", description: "Widget", quantity: 1, price: 10 }]);
    expect(result).toBe("[0~Widget~1~10]");
  });

  it("builds multiple items", () => {
    const result = buildItemsString([
      { code: "0", description: "Item 1", quantity: 1, price: 8 },
      { code: "0", description: "Item 2", quantity: 2, price: 1 },
    ]);
    expect(result).toBe("[0~Item 1~1~8][0~Item 2~2~1]");
  });

  it("builds items with custom codes", () => {
    const result = buildItemsString([
      { code: "001", description: "demo1", quantity: 2, price: 50 },
      { code: "002", description: "demo2", quantity: 1, price: 100 },
    ]);
    expect(result).toBe("[001~demo1~2~50][002~demo2~1~100]");
  });

  it("returns empty string for empty array", () => {
    expect(buildItemsString([])).toBe("");
  });
});

// ─── calculateItemsTotal ────────────────────────────────────────────────────

describe("calculateItemsTotal", () => {
  it("calculates total for multiple items", () => {
    const total = calculateItemsTotal([
      { code: "0", description: "Item 1", quantity: 1, price: 8 },
      { code: "0", description: "Item 2", quantity: 2, price: 1 },
    ]);
    expect(total).toBe(10);
  });

  it("returns 0 for empty array", () => {
    expect(calculateItemsTotal([])).toBe(0);
  });

  it("handles single item", () => {
    const total = calculateItemsTotal([{ code: "0", description: "X", quantity: 3, price: 50 }]);
    expect(total).toBe(150);
  });
});

// ─── isValidMasof ────────────────────────────────────────────────────────────

describe("isValidMasof", () => {
  it("accepts valid 10-digit masof", () => {
    expect(isValidMasof("0010131918")).toBe(true);
  });

  it("accepts production masof", () => {
    expect(isValidMasof("1234567890")).toBe(true);
  });

  it("rejects 9-digit masof", () => {
    expect(isValidMasof("001013191")).toBe(false);
  });

  it("rejects 11-digit masof", () => {
    expect(isValidMasof("00101319180")).toBe(false);
  });

  it("rejects non-numeric masof", () => {
    expect(isValidMasof("001013191a")).toBe(false);
  });

  it("rejects empty string", () => {
    expect(isValidMasof("")).toBe(false);
  });
});

// ─── isTestMasof ─────────────────────────────────────────────────────────────

describe("isTestMasof", () => {
  it("detects test masof (starts with 00100)", () => {
    expect(isTestMasof("0010020610")).toBe(true);
  });

  it("detects another test masof", () => {
    expect(isTestMasof("0010099999")).toBe(true);
  });

  it("rejects production masof", () => {
    expect(isTestMasof("1234567890")).toBe(false);
  });

  it("rejects masof starting with 00200", () => {
    expect(isTestMasof("0020020610")).toBe(false);
  });
});

// ─── isValidToken ────────────────────────────────────────────────────────────

describe("isValidToken", () => {
  it("accepts valid 19-digit token", () => {
    expect(isValidToken("1315872608557940000")).toBe(true);
  });

  it("rejects 18-digit token", () => {
    expect(isValidToken("131587260855794000")).toBe(false);
  });

  it("rejects 20-digit token", () => {
    expect(isValidToken("13158726085579400001")).toBe(false);
  });

  it("rejects non-numeric token", () => {
    expect(isValidToken("131587260855794000a")).toBe(false);
  });
});

// ─── isValidEmail ────────────────────────────────────────────────────────────

describe("isValidEmail", () => {
  it("accepts valid email", () => {
    expect(isValidEmail("test@yaad.net")).toBe(true);
  });

  it("accepts email with subdomain", () => {
    expect(isValidEmail("user@mail.example.com")).toBe(true);
  });

  it("rejects email without @", () => {
    expect(isValidEmail("testexample.com")).toBe(false);
  });

  it("rejects email without domain", () => {
    expect(isValidEmail("test@")).toBe(false);
  });

  it("rejects empty string", () => {
    expect(isValidEmail("")).toBe(false);
  });
});

// ─── isValidIsraeliId ────────────────────────────────────────────────────────

describe("isValidIsraeliId", () => {
  it("accepts test ID 000000000", () => {
    expect(isValidIsraeliId("000000000")).toBe(true);
  });

  it("accepts known valid ID from API docs", () => {
    // 203269535 is used in all Hypay API examples
    expect(isValidIsraeliId("203269535")).toBe(true);
  });

  it("accepts the test ID 890108558", () => {
    // This is specifically listed as a test ID in the API docs
    expect(isValidIsraeliId("890108558")).toBe(true);
  });

  it("rejects 8-digit number", () => {
    expect(isValidIsraeliId("12345678")).toBe(false);
  });

  it("rejects 10-digit number", () => {
    expect(isValidIsraeliId("1234567890")).toBe(false);
  });

  it("rejects non-numeric string", () => {
    expect(isValidIsraeliId("12345678a")).toBe(false);
  });

  it("rejects empty string", () => {
    expect(isValidIsraeliId("")).toBe(false);
  });
});
