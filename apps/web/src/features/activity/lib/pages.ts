const PAGE_SIZE = 10;
const ALL_PAGES_UP_TO = 7;
const EDGE_RUN = 5;

export type PageItem = number | "gap";

export function pageCount(total: number): number {
  return Math.max(1, Math.ceil(total / PAGE_SIZE));
}

export function pageSlice<T>(items: readonly T[], page: number): T[] {
  return items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
}

function range(from: number, to: number): number[] {
  return Array.from({ length: to - from + 1 }, (_, index) => from + index);
}

export function pageItems(page: number, pages: number): PageItem[] {
  if (pages <= ALL_PAGES_UP_TO) return range(1, pages);
  if (page < EDGE_RUN) return [...range(1, EDGE_RUN), "gap", pages];
  if (page > pages - EDGE_RUN + 1) return [1, "gap", ...range(pages - EDGE_RUN + 1, pages)];
  return [1, "gap", page - 1, page, page + 1, "gap", pages];
}
