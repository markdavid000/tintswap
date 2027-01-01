import { describe, expect, it } from "vitest";
import { orderExpiry, parseRuns, planBudget, planEnd, runsLeft, stepRuns } from "./schedule";

const NOW = 1_800_000_000n;
const DAY = 86_400n;

describe("schedule", () => {
  it("ends orders after the chosen days, keeping 7 days inside the limit", () => {
    expect(orderExpiry(NOW, "1d")).toBe(NOW + DAY);
    expect(orderExpiry(NOW, "3d")).toBe(NOW + 3n * DAY);
    expect(orderExpiry(NOW, "7d")).toBe(NOW + 7n * DAY - 300n);
  });

  it("ends a plan half a step after its last buy", () => {
    expect(planEnd(NOW, DAY, 4)).toBe(NOW + 3n * DAY + DAY / 2n);
    expect(planEnd(NOW, 3_600n, 1)).toBe(NOW + 1_800n);
  });

  it("counts the buys still to come", () => {
    expect(runsLeft(NOW, NOW + 3n * DAY + DAY / 2n, DAY)).toBe(4);
    expect(runsLeft(NOW + DAY, NOW, DAY)).toBe(0);
  });

  it("sets aside each buy times the number of buys, exactly", () => {
    expect(planBudget(333_333n, 3)).toBe(999_999n);
    expect(planBudget(18_000_000_000_000_000n, 52)).toBe(936_000_000_000_000_000n);
  });

  it("steps the number of buys within 1 and 52", () => {
    expect(stepRuns(10, 1)).toBe(11);
    expect(stepRuns(1, -1)).toBe(1);
    expect(stepRuns(52, 1)).toBe(52);
    expect(stepRuns(null, 1)).toBe(1);
  });

  it("accepts between 1 and 52 buys", () => {
    expect(parseRuns("4")).toBe(4);
    expect(parseRuns("0")).toBeNull();
    expect(parseRuns("53")).toBeNull();
    expect(parseRuns("")).toBeNull();
  });
});
