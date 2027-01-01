import { developersCopy as copy } from "../copy";
import { type CodeTokenKind, highlight } from "../lib/highlight";
import { CopyButton } from "./copy-button";

const TOKEN_CLASS: Record<CodeTokenKind, string> = {
  keyword: "text-code-keyword",
  string: "text-code-string",
  number: "text-code-number",
  comment: "text-code-comment italic",
  punctuation: "text-code-punctuation",
  function: "text-code-function",
  type: "text-code-type",
  property: "text-code-property",
  plain: "text-foreground",
};

interface CodeBlockProps {
  code: string;
  title: string;
}

export function CodeBlock({ code, title }: CodeBlockProps) {
  const lines = highlight(code);
  return (
    <div className="overflow-hidden rounded-[16px] bg-surface-2">
      <div className="flex items-center justify-between gap-3 border-b border-border py-1 pr-1 pl-4">
        <span className="text-sm font-semibold text-muted-foreground">{copy.language}</span>
        <CopyButton text={code} label={copy.copyCode(title)} done={copy.codeCopied} />
      </div>
      <pre className="overflow-x-auto py-4 font-mono text-[13px] leading-6">
        <code className="grid min-w-max">
          {lines.map((line) => (
            <span key={line.number} className="flex pr-4">
              <span
                aria-hidden
                className="w-10 shrink-0 pr-4 text-right text-faint-foreground tabular-nums select-none"
              >
                {line.number}
              </span>
              <span className="whitespace-pre">
                {line.tokens.map((token) => (
                  <span key={token.offset} className={TOKEN_CLASS[token.kind]}>
                    {token.text}
                  </span>
                ))}
              </span>
            </span>
          ))}
        </code>
      </pre>
    </div>
  );
}
