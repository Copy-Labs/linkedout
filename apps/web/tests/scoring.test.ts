import { describe, expect, it } from "vitest";
import {
  confidenceFor,
  confidenceMargin,
  consistencyLabel,
  hasEnoughReports,
  MIN_REPORTS_FOR_SCORE,
  scoreIndex,
  toxicityIndex,
} from "../convex/lib/scoring";

describe("toxicityIndex", () => {
  it("returns zero with no approved stories", () => {
    expect(toxicityIndex(0, 0)).toBe(0);
  });

  it("scales weighted reports against the number of stories", () => {
    expect(toxicityIndex(3, 1)).toBe(50);
    expect(toxicityIndex(6, 1)).toBe(100);
  });

  it("never exceeds 100", () => {
    expect(toxicityIndex(60, 1)).toBe(100);
  });
});

describe("scoreIndex", () => {
  it("weights verifiable issues more heavily than subjective friction", () => {
    expect(scoreIndex(3, 0, 1)).toBeGreaterThan(scoreIndex(0, 1, 1));
  });

  it("stays within 0-100 and handles empty data", () => {
    expect(scoreIndex(0, 0, 0)).toBe(0);
    expect(scoreIndex(30, 20, 1)).toBe(100);
  });
});

describe("hasEnoughReports", () => {
  it("withholds the score until the minimum number of reports exists", () => {
    expect(MIN_REPORTS_FOR_SCORE).toBe(3);
    expect(hasEnoughReports(0)).toBe(false);
    expect(hasEnoughReports(2)).toBe(false);
    expect(hasEnoughReports(3)).toBe(true);
    expect(hasEnoughReports(50)).toBe(true);
  });
});

describe("confidenceMargin", () => {
  it("narrows as the sample grows", () => {
    expect(confidenceMargin(1)).toBeGreaterThan(confidenceMargin(5));
    expect(confidenceMargin(5)).toBeGreaterThan(confidenceMargin(30));
  });
});

describe("consistencyLabel", () => {
  it("describes how concentrated the reports are", () => {
    expect(consistencyLabel(1, 1)).toBe("thin");
    expect(consistencyLabel(3, 3)).toBe("concentrated");
    expect(consistencyLabel(3, 1)).toBe("mixed");
  });
});

describe("confidenceFor", () => {
  it("moves from low to medium to high with volume", () => {
    expect(confidenceFor(0)).toBe("low");
    expect(confidenceFor(2)).toBe("low");
    expect(confidenceFor(3)).toBe("medium");
    expect(confidenceFor(9)).toBe("medium");
    expect(confidenceFor(10)).toBe("high");
  });
});
