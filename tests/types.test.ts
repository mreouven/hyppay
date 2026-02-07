import { describe, it, expect } from "vitest";
import {
  Coin,
  PageLang,
  TashType,
  Bank,
  Brand,
  Issuer,
  HKNewStatus,
  SpecialCardType,
  HypayError,
  HypayNetworkError,
  HypayTimeoutError,
} from "../src/types";

// ─── Enums ───────────────────────────────────────────────────────────────────

describe("Coin enum", () => {
  it("has correct values", () => {
    expect(Coin.ILS).toBe(1);
    expect(Coin.USD).toBe(2);
    expect(Coin.EUR).toBe(3);
    expect(Coin.GBP).toBe(4);
  });
});

describe("PageLang enum", () => {
  it("has correct values", () => {
    expect(PageLang.HEB).toBe("HEB");
    expect(PageLang.ENG).toBe("ENG");
  });
});

describe("TashType enum", () => {
  it("has correct values", () => {
    expect(TashType.Regular).toBe(1);
    expect(TashType.Credit).toBe(6);
  });
});

describe("Bank enum", () => {
  it("has correct values", () => {
    expect(Bank.Isracard).toBe(1);
    expect(Bank.VisaCal).toBe(2);
    expect(Bank.Diners).toBe(3);
    expect(Bank.Amex).toBe(4);
    expect(Bank.MAX).toBe(6);
    expect(Bank.BIT).toBe(99);
  });
});

describe("Brand enum", () => {
  it("has correct values", () => {
    expect(Brand.PL).toBe(0);
    expect(Brand.MasterCard).toBe(1);
    expect(Brand.Visa).toBe(2);
    expect(Brand.Diners).toBe(3);
    expect(Brand.Amex).toBe(4);
    expect(Brand.Isracard).toBe(5);
  });
});

describe("Issuer enum", () => {
  it("has correct values", () => {
    expect(Issuer.Foreign).toBe(0);
    expect(Issuer.Isracard).toBe(1);
    expect(Issuer.VisaCal).toBe(2);
    expect(Issuer.JCB).toBe(5);
    expect(Issuer.MAX).toBe(6);
  });
});

describe("HKNewStatus enum", () => {
  it("has correct values", () => {
    expect(HKNewStatus.Terminate).toBe(1);
    expect(HKNewStatus.Activate).toBe(2);
  });
});

describe("SpecialCardType enum", () => {
  it("has correct values", () => {
    expect(SpecialCardType.Default).toBe("00");
    expect(SpecialCardType.Immediate).toBe("01");
    expect(SpecialCardType.Club).toBe("70");
    expect(SpecialCardType.PetrolCard).toBe("03");
    expect(SpecialCardType.Tourist).toBe("99");
  });
});

// ─── Error Classes ───────────────────────────────────────────────────────────

describe("HypayError", () => {
  it("creates error with all properties", () => {
    const error = new HypayError("Test error", "901", "CCode=901", { CCode: "901" });
    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(HypayError);
    expect(error.name).toBe("HypayError");
    expect(error.message).toBe("Test error");
    expect(error.code).toBe("901");
    expect(error.raw).toBe("CCode=901");
    expect(error.params).toEqual({ CCode: "901" });
  });

  it("is catchable as Error", () => {
    const error = new HypayError("msg", "1", "", {});
    expect(() => {
      throw error;
    }).toThrow("msg");
  });
});

describe("HypayNetworkError", () => {
  it("creates error with cause", () => {
    const cause = new TypeError("fetch failed");
    const error = new HypayNetworkError("Network error", cause);
    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(HypayNetworkError);
    expect(error.name).toBe("HypayNetworkError");
    expect(error.message).toBe("Network error");
    expect(error.cause).toBe(cause);
  });

  it("handles non-Error cause", () => {
    const error = new HypayNetworkError("fail", "string cause");
    expect(error.cause).toBe("string cause");
  });
});

describe("HypayTimeoutError", () => {
  it("creates error with timeout info", () => {
    const error = new HypayTimeoutError(30000);
    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(HypayTimeoutError);
    expect(error.name).toBe("HypayTimeoutError");
    expect(error.message).toContain("30000");
    expect(error.timeoutMs).toBe(30000);
  });

  it("creates error with custom timeout", () => {
    const error = new HypayTimeoutError(5000);
    expect(error.timeoutMs).toBe(5000);
    expect(error.message).toContain("5000");
  });
});
