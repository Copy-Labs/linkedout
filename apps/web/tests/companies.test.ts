import { describe, expect, it } from "vitest";
import { normalize } from "../convex/companies";

describe("normalize", () => {
  it("makes differently spelled company names comparable", () => {
    expect(normalize("  Acme   Inc. ")).toBe("acme inc.");
    expect(normalize("ACME INC.")).toBe("acme inc.");
    expect(normalize("Acme\tInc.")).toBe("acme inc.");
  });

  it("keeps distinct companies distinct", () => {
    expect(normalize("Acme Corp")).not.toBe(normalize("Acme Labs"));
  });
});
