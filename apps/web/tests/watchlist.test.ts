import { describe, expect, it } from "vitest";
import { removeEntry, toggleEntry, type WatchedCompany } from "../src/lib/watchlist";

const acme: WatchedCompany = { id: "acme", slug: "acme", name: "Acme" };
const other: WatchedCompany = { id: "other", slug: "other", name: "Other" };

describe("watchlist", () => {
  it("adds a company once and toggles it off", () => {
    const added = toggleEntry([], acme);
    expect(added).toEqual([acme]);
    expect(toggleEntry(added, acme)).toEqual([]);
  });

  it("keeps other entries when removing one", () => {
    expect(removeEntry([acme, other], "acme")).toEqual([other]);
  });
});
