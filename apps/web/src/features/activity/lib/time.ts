export function timeAgo(seconds: number, now: number, justNow: string) {
  const elapsed = Math.max(0, now - seconds);
  if (elapsed < 60) return justNow;
  const format = new Intl.RelativeTimeFormat(undefined, { numeric: "auto", style: "short" });
  if (elapsed < 3600) return format.format(-Math.floor(elapsed / 60), "minute");
  if (elapsed < 86_400) return format.format(-Math.floor(elapsed / 3600), "hour");
  if (elapsed < 30 * 86_400) return format.format(-Math.floor(elapsed / 86_400), "day");
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(
    seconds * 1000
  );
}

export function fullDate(seconds: number) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "long", timeStyle: "short" }).format(
    seconds * 1000
  );
}
