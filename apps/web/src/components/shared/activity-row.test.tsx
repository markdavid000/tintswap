import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { explorerReceiptUrl } from "@/config/chain";
import { findToken } from "@/config/tokens";
import { ActivityRow } from "./activity-row";
import { sharedCopy } from "./copy";

const usdt = findToken("USDT");
if (!usdt) throw new Error("USDT is missing.");

const HASH = `0x${"7".repeat(64)}` as const;

describe("ActivityRow", () => {
  it("shows a balance proof with the amount proved and its receipt", () => {
    render(
      <ul>
        <ActivityRow
          entry={{
            kind: "proof",
            hash: HASH,
            time: 1_000,
            tokens: [usdt],
            threshold: 250_000_000n,
            proofId: 4n,
          }}
          now={1_010}
        />
      </ul>
    );
    expect(screen.getByText(sharedCopy.activity.proof("USDT"))).toBeInTheDocument();
    expect(screen.getByText(sharedCopy.activity.proofDetail("250", "USDT"))).toBeInTheDocument();
    expect(screen.getByRole("link")).toHaveAttribute("href", explorerReceiptUrl(HASH));
  });
});
