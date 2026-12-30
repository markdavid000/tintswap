import { describe, expect, it } from "vitest";
import { accessEnd, shareEndDate } from "./durations";

describe("durations", () => {
  it("ends a share 1 day, 30 days or 1 year from now", () => {
    const now = 1_800_000_000_000;
    expect(shareEndDate("day", now).getTime()).toBe(now + 86_400_000);
    expect(shareEndDate("month", now).getTime()).toBe(now + 30 * 86_400_000);
    expect(shareEndDate("year", now).getTime()).toBe(now + 365 * 86_400_000);
  });

  it("reads an end time as none, forever or a date", () => {
    expect(accessEnd(0n)).toEqual({ kind: "none" });
    expect(accessEnd(2n ** 64n - 1n)).toEqual({ kind: "forever" });
    expect(accessEnd(1_800_000_000n)).toEqual({ kind: "at", date: new Date(1_800_000_000_000) });
  });
});
