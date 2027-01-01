interface Window {
  startedAt: number;
  count: number;
}

export function createRateLimit(limit: number, windowMs: number) {
  const windows = new Map<string, Window>();

  return function allow(key: string, now = Date.now()): boolean {
    for (const [stored, window] of windows) {
      if (now - window.startedAt >= windowMs) windows.delete(stored);
    }
    const current = windows.get(key);
    if (!current) {
      windows.set(key, { startedAt: now, count: 1 });
      return true;
    }
    if (current.count >= limit) return false;
    current.count += 1;
    return true;
  };
}

export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  return first || request.headers.get("x-real-ip") || "unknown";
}
