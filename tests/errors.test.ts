import { describe, it, expect } from "vitest";
import {
  HYPAY_ERROR_CODES,
  SHVA_ERROR_CODES,
  ALL_ERROR_CODES,
  getErrorMessage,
  isSuccessCode,
  isShvaError,
  isHypayError,
} from "../src/errors";

// ─── Error Code Maps ─────────────────────────────────────────────────────────

describe("Error Code Maps", () => {
  it("HYPAY_ERROR_CODES contains critical error codes", () => {
    expect(HYPAY_ERROR_CODES["901"]).toBeDefined();
    expect(HYPAY_ERROR_CODES["902"]).toBeDefined();
    expect(HYPAY_ERROR_CODES["999"]).toBeDefined();
    expect(HYPAY_ERROR_CODES["33"]).toBeDefined();
    expect(HYPAY_ERROR_CODES["400"]).toBeDefined();
    expect(HYPAY_ERROR_CODES["250"]).toBeDefined();
  });

  it("SHVA_ERROR_CODES contains approval code", () => {
    expect(SHVA_ERROR_CODES["0"]).toBe("Approved");
    expect(SHVA_ERROR_CODES["000"]).toBe("Approved");
  });

  it("SHVA_ERROR_CODES contains card block codes", () => {
    expect(SHVA_ERROR_CODES["1"]).toBeDefined();
    expect(SHVA_ERROR_CODES["2"]).toBeDefined();
  });

  it("ALL_ERROR_CODES merges both maps", () => {
    // Shva codes
    expect(ALL_ERROR_CODES["0"]).toBe("Approved");
    expect(ALL_ERROR_CODES["1"]).toBeDefined();
    // Hypay codes
    expect(ALL_ERROR_CODES["901"]).toBeDefined();
    expect(ALL_ERROR_CODES["999"]).toBeDefined();
  });

  it("Hypay codes override Shva codes on collision", () => {
    // SHVA_ERROR_CODES["33"] = "Invalid card", HYPAY_ERROR_CODES["33"] = "Refund amount..."
    // Since HYPAY_ERROR_CODES is spread second, it takes precedence
    expect(ALL_ERROR_CODES["33"]).toBe(HYPAY_ERROR_CODES["33"]);
  });
});

// ─── getErrorMessage ─────────────────────────────────────────────────────────

describe("getErrorMessage", () => {
  it("returns description for known Hypay code", () => {
    expect(getErrorMessage("999")).toBe("Communication error");
  });

  it("returns description for known Shva code", () => {
    expect(getErrorMessage("0")).toBe("Approved");
  });

  it("returns description for CVV error", () => {
    expect(getErrorMessage("6")).toContain("CVV");
  });

  it("returns description for terminal error", () => {
    expect(getErrorMessage("901")).toContain("Terminal");
  });

  it("returns generic message for unknown code", () => {
    const msg = getErrorMessage("12345");
    expect(msg).toContain("Unknown error");
    expect(msg).toContain("12345");
  });

  it("returns generic message for empty code", () => {
    const msg = getErrorMessage("");
    expect(msg).toContain("Unknown error");
  });
});

// ─── isSuccessCode ───────────────────────────────────────────────────────────

describe("isSuccessCode", () => {
  it("returns true for approved (0)", () => {
    expect(isSuccessCode("0")).toBe(true);
  });

  it("returns true for J2 check (600)", () => {
    expect(isSuccessCode("600")).toBe(true);
  });

  it("returns true for J5 reservation (700)", () => {
    expect(isSuccessCode("700")).toBe(true);
  });

  it("returns true for postpone (800)", () => {
    expect(isSuccessCode("800")).toBe(true);
  });

  it("returns false for error code 1", () => {
    expect(isSuccessCode("1")).toBe(false);
  });

  it("returns false for error code 901", () => {
    expect(isSuccessCode("901")).toBe(false);
  });

  it("returns false for error code 999", () => {
    expect(isSuccessCode("999")).toBe(false);
  });

  it("returns false for empty string", () => {
    expect(isSuccessCode("")).toBe(false);
  });

  it("returns false for 000 (three-digit zero)", () => {
    expect(isSuccessCode("000")).toBe(false);
  });
});

// ─── isShvaError ─────────────────────────────────────────────────────────────

describe("isShvaError", () => {
  it("returns true for code 1", () => {
    expect(isShvaError("1")).toBe(true);
  });

  it("returns true for code 6 (CVV error)", () => {
    expect(isShvaError("6")).toBe(true);
  });

  it("returns true for code 173 (duplicate)", () => {
    expect(isShvaError("173")).toBe(true);
  });

  it("returns true for code 200", () => {
    expect(isShvaError("200")).toBe(true);
  });

  it("returns false for code 0 (approved)", () => {
    // 0 is not an error, it's success
    expect(isShvaError("0")).toBe(false);
  });

  it("returns false for code 201", () => {
    expect(isShvaError("201")).toBe(false);
  });

  it("returns false for code 999", () => {
    expect(isShvaError("999")).toBe(false);
  });

  it("returns false for non-numeric", () => {
    expect(isShvaError("abc")).toBe(false);
  });
});

// ─── isHypayError ────────────────────────────────────────────────────────────

describe("isHypayError", () => {
  it("returns true for code 901", () => {
    expect(isHypayError("901")).toBe(true);
  });

  it("returns true for code 999", () => {
    expect(isHypayError("999")).toBe(true);
  });

  it("returns true for code 250", () => {
    expect(isHypayError("250")).toBe(true);
  });

  it("returns true for code 401", () => {
    expect(isHypayError("401")).toBe(true);
  });

  it("returns false for code 600 (J2 check)", () => {
    expect(isHypayError("600")).toBe(false);
  });

  it("returns false for code 700 (J5 reservation)", () => {
    expect(isHypayError("700")).toBe(false);
  });

  it("returns false for code 800 (postpone)", () => {
    expect(isHypayError("800")).toBe(false);
  });

  it("returns false for code 0 (approved)", () => {
    expect(isHypayError("0")).toBe(false);
  });

  it("returns false for code 6 (Shva error)", () => {
    expect(isHypayError("6")).toBe(false);
  });

  it("returns false for non-numeric", () => {
    expect(isHypayError("abc")).toBe(false);
  });
});
