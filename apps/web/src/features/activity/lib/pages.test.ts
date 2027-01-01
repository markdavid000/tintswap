import { describe, expect, it } from "vitest";
import { pageCount, pageItems, pageSlice } from "./pages";

describe("pages", () => {
  it("counts pages of ten and never drops below one", () => {
    expect(pageCount(0)).toBe(1);
    expect(pageCount(10)).toBe(1);
    expect(pageCount(11)).toBe(2);
    expect(pageCount(95)).toBe(10);
  });

  it("slices the entries of one page", () => {
    const items = Array.from({ length: 25 }, (_, index) => index);
    expect(pageSlice(items, 1)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(pageSlice(items, 3)).toEqual([20, 21, 22, 23, 24]);
  });

  it("lists every page when there are few", () => {
    expect(pageItems(1, 1)).toEqual([1]);
    expect(pageItems(3, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(pageItems(1, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("keeps the first, last and nearby pages and folds the rest", () => {
    expect(pageItems(1, 12)).toEqual([1, 2, 3, 4, 5, "gap", 12]);
    expect(pageItems(6, 12)).toEqual([1, "gap", 5, 6, 7, "gap", 12]);
    expect(pageItems(12, 12)).toEqual([1, "gap", 8, 9, 10, 11, 12]);
    expect(pageItems(4, 12)).toEqual([1, 2, 3, 4, 5, "gap", 12]);
  });
});
