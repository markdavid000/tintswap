import { ChevronDownIcon, SearchIcon } from "@/components/ui/icons";
import { activityCopy } from "../copy";
import { TIME_FILTERS, type TimeFilter, TYPE_FILTERS, type TypeFilter } from "../lib/filter";

const copy = activityCopy.filters;
const SELECT =
  "h-10 w-full cursor-pointer appearance-none rounded-full border border-border bg-surface pr-9 pl-4 text-sm font-semibold text-foreground outline-none focus-visible:ring-4 focus-visible:ring-accent/25";

interface ActivityFiltersProps {
  type: TypeFilter;
  time: TimeFilter;
  search: string;
  onType: (value: TypeFilter) => void;
  onTime: (value: TimeFilter) => void;
  onSearch: (value: string) => void;
}

function isType(value: string): value is TypeFilter {
  return TYPE_FILTERS.some((option) => option === value);
}

function isTime(value: string): value is TimeFilter {
  return TIME_FILTERS.some((option) => option === value);
}

export function ActivityFilters(props: ActivityFiltersProps) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <div className="grid grid-cols-2 gap-2 sm:flex">
        <label className="relative sm:w-40">
          <span className="sr-only">{copy.typeLabel}</span>
          <select
            className={SELECT}
            value={props.type}
            onChange={(event) => {
              if (isType(event.target.value)) props.onType(event.target.value);
            }}
          >
            {TYPE_FILTERS.map((option) => (
              <option key={option} value={option}>
                {copy.types[option]}
              </option>
            ))}
          </select>
          <ChevronDownIcon className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
        </label>
        <label className="relative sm:w-36">
          <span className="sr-only">{copy.timeLabel}</span>
          <select
            className={SELECT}
            value={props.time}
            onChange={(event) => {
              if (isTime(event.target.value)) props.onTime(event.target.value);
            }}
          >
            {TIME_FILTERS.map((option) => (
              <option key={option} value={option}>
                {copy.times[option]}
              </option>
            ))}
          </select>
          <ChevronDownIcon className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
        </label>
      </div>
      <label className="relative flex-1">
        <span className="sr-only">{copy.searchLabel}</span>
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          value={props.search}
          onChange={(event) => props.onSearch(event.target.value)}
          placeholder={copy.searchPlaceholder}
          className="h-10 w-full rounded-full border border-border bg-surface pr-4 pl-10 text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-4 focus-visible:ring-accent/25"
        />
      </label>
    </div>
  );
}
