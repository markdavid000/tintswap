import { describe, expect, it } from "vitest";
import { isMarketOpen, nyseHolidays } from "./market-hours";

const at = (iso: string) => new Date(iso);

describe("market hours", () => {
  it("keeps crypto open at any time", () => {
    expect(isMarketOpen("crypto", at("2027-01-02T03:00:00Z"))).toBe(true);
    expect(isMarketOpen("crypto", at("2026-12-25T12:00:00Z"))).toBe(true);
  });

  it("opens the stock market from 9:30 to 16:00 New York time on weekdays", () => {
    expect(isMarketOpen("nyse", at("2027-01-04T14:29:00Z"))).toBe(false);
    expect(isMarketOpen("nyse", at("2027-01-04T14:30:00Z"))).toBe(true);
    expect(isMarketOpen("nyse", at("2027-01-04T20:59:00Z"))).toBe(true);
    expect(isMarketOpen("nyse", at("2027-01-04T21:00:00Z"))).toBe(false);
    expect(isMarketOpen("nyse", at("2027-01-02T16:00:00Z"))).toBe(false);
    expect(isMarketOpen("nyse", at("2027-01-03T16:00:00Z"))).toBe(false);
  });

  it("follows daylight saving time in New York", () => {
    expect(isMarketOpen("nyse", at("2027-03-15T13:30:00Z"))).toBe(true);
    expect(isMarketOpen("nyse", at("2027-03-12T13:30:00Z"))).toBe(false);
    expect(isMarketOpen("nyse", at("2027-11-08T14:29:00Z"))).toBe(false);
    expect(isMarketOpen("nyse", at("2027-11-05T13:30:00Z"))).toBe(true);
  });

  it("closes the stock market on its holidays, moving weekend holidays to a weekday", () => {
    expect([...nyseHolidays(2027)].sort()).toEqual([
      "2027-01-01",
      "2027-01-18",
      "2027-02-15",
      "2027-03-26",
      "2027-05-31",
      "2027-06-18",
      "2027-07-05",
      "2027-09-06",
      "2027-11-25",
      "2027-12-24",
    ]);
    expect(nyseHolidays(2022).has("2021-12-31")).toBe(false);
    expect(nyseHolidays(2022).has("2022-01-01")).toBe(false);
    expect(nyseHolidays(2023).has("2023-01-02")).toBe(true);
    expect(isMarketOpen("nyse", at("2027-11-25T16:00:00Z"))).toBe(false);
    expect(isMarketOpen("nyse", at("2027-03-26T16:00:00Z"))).toBe(false);
  });

  it("opens currencies and metals from Sunday 17:00 to Friday 17:00 New York time", () => {
    for (const market of ["forex", "metals"] as const) {
      expect(isMarketOpen(market, at("2027-01-01T21:59:00Z"))).toBe(true);
      expect(isMarketOpen(market, at("2027-01-01T22:00:00Z"))).toBe(false);
      expect(isMarketOpen(market, at("2027-01-02T12:00:00Z"))).toBe(false);
      expect(isMarketOpen(market, at("2027-01-03T21:59:00Z"))).toBe(false);
      expect(isMarketOpen(market, at("2027-01-03T22:00:00Z"))).toBe(true);
      expect(isMarketOpen(market, at("2027-01-06T03:00:00Z"))).toBe(true);
    }
  });
});
