import { describe, expect, it } from "vitest";
import { type CodeTokenKind, highlight } from "./highlight";

function kinds(code: string) {
  return highlight(code).flatMap((line) =>
    line.tokens
      .filter((token) => token.text.trim().length > 0)
      .map((token): [string, CodeTokenKind] => [token.text, token.kind])
  );
}

describe("highlight", () => {
  it("colours imports, names and strings", () => {
    expect(kinds('import { ZamaProvider, useGrantPermit } from "@zama-fhe/react-sdk";')).toEqual([
      ["import", "keyword"],
      ["{", "punctuation"],
      ["ZamaProvider", "type"],
      [",", "punctuation"],
      ["useGrantPermit", "plain"],
      ["}", "punctuation"],
      ["from", "keyword"],
      ['"@zama-fhe/react-sdk"', "string"],
      [";", "punctuation"],
    ]);
  });

  it("tells calls, properties, numbers and comments apart", () => {
    expect(
      kinds(
        "const until = Math.floor(Date.now() / 1000) + 86_400n; // later\nwrite({ address: POOL })"
      )
    ).toEqual([
      ["const", "keyword"],
      ["until", "plain"],
      ["=", "punctuation"],
      ["Math", "type"],
      [".", "punctuation"],
      ["floor", "function"],
      ["(", "punctuation"],
      ["Date", "type"],
      [".", "punctuation"],
      ["now", "function"],
      ["(", "punctuation"],
      [")", "punctuation"],
      ["/", "punctuation"],
      ["1000", "number"],
      [")", "punctuation"],
      ["+", "punctuation"],
      ["86_400n", "number"],
      [";", "punctuation"],
      ["// later", "comment"],
      ["write", "function"],
      ["(", "punctuation"],
      ["{", "punctuation"],
      ["address", "property"],
      [":", "punctuation"],
      ["POOL", "type"],
      ["}", "punctuation"],
      [")", "punctuation"],
    ]);
  });

  it("colours JSX tags and template strings", () => {
    expect(kinds("<button onClick={go}>Reveal</button> `0x${string}`")).toEqual([
      ["<", "punctuation"],
      ["button", "type"],
      ["onClick", "plain"],
      ["=", "punctuation"],
      ["{", "punctuation"],
      ["go", "plain"],
      ["}", "punctuation"],
      [">", "punctuation"],
      ["Reveal", "plain"],
      ["<", "punctuation"],
      ["/", "punctuation"],
      ["button", "type"],
      [">", "punctuation"],
      ["`0x${string}`", "string"],
    ]);
  });

  it("splits into numbered lines without losing any text", () => {
    const code = "const a = `one\ntwo`;\n\nreturn a;";
    const lines = highlight(code);
    expect(lines.map((line) => line.number)).toEqual([1, 2, 3, 4]);
    expect(lines.map((line) => line.tokens.map((token) => token.text).join("")).join("\n")).toBe(
      code
    );
    expect(lines[2]?.tokens).toEqual([]);
    const offsets = lines.flatMap((line) => line.tokens.map((token) => token.offset));
    expect(new Set(offsets).size).toBe(offsets.length);
  });
});
