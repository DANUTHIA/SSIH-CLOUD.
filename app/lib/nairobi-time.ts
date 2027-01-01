const NAIROBI_OFFSET_MS = 3 * 60 * 60 * 1000;

export function nairobiStartOfDay(date = new Date(), daysAgo = 0, monthStart = false): Date {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = new Map(parts.map((part) => [part.type, part.value]));
  const year = Number(values.get("year"));
  const month = Number(values.get("month"));
  const day = monthStart ? 1 : Number(values.get("day")) - daysAgo;
  return new Date(Date.UTC(year, month - 1, day) - NAIROBI_OFFSET_MS);
}

export function nairobiPeriodStart(period: string, now = new Date()): Date {
  const periodDays: Record<string, number | null> = {
    "7d": 7,
    "30d": 30,
    "90d": 90,
    "1y": 365,
    all: null,
  };
  if (!(period in periodDays)) throw new Error("Unsupported analytics period.");
  const days = periodDays[period];
  return days === null ? new Date(0) : nairobiStartOfDay(now, days);
}
