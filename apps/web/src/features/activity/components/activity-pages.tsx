import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { activityCopy } from "../copy";
import { pageItems } from "../lib/pages";

const copy = activityCopy.pages;

interface ActivityPagesProps {
  page: number;
  pages: number;
  onPage: (page: number) => void;
}

export function ActivityPages({ page, pages, onPage }: ActivityPagesProps) {
  if (pages <= 1) return null;
  return (
    <nav
      aria-label={copy.label}
      className="flex items-center justify-between gap-2 sm:justify-center"
    >
      <Button
        variant="outline"
        className="px-3 sm:px-4"
        disabled={page === 1}
        onClick={() => onPage(page - 1)}
      >
        {copy.previous}
      </Button>
      <span className="px-2 text-base font-semibold tabular-nums sm:hidden">
        {copy.position(page, pages)}
      </span>
      <ul className="hidden items-center gap-1 sm:flex">
        {pageItems(page, pages).map((item, index) =>
          item === "gap" ? (
            <li
              key={`gap-${index}`}
              aria-hidden
              className="w-6 text-center text-base text-muted-foreground"
            >
              {copy.gap}
            </li>
          ) : (
            <li key={item}>
              <button
                type="button"
                onClick={() => onPage(item)}
                aria-label={copy.page(item)}
                aria-current={item === page ? "page" : undefined}
                className={cn(
                  "size-10 cursor-pointer rounded-full text-base font-semibold tabular-nums transition-colors outline-none focus-visible:ring-4 focus-visible:ring-accent/25",
                  item === page
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:bg-surface-2 hover:text-foreground"
                )}
              >
                {item}
              </button>
            </li>
          )
        )}
      </ul>
      <Button
        variant="outline"
        className="px-3 sm:px-4"
        disabled={page === pages}
        onClick={() => onPage(page + 1)}
      >
        {copy.next}
      </Button>
    </nav>
  );
}
