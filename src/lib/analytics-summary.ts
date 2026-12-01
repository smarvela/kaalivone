export type CounterRow = {
  day: string;
  hour: number;
  kind: string;
  path: string;
  referrerHost: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  device: string;
  count: number;
};

export type VisitorRow = { day: string; count: number };

export type WindowStats = {
  pageviews: number;
  visitors: number;
  started: number;
  completed: number;
  shared: number;
  mobile: number;
  desktop: number;
  topPages: { label: string; count: number }[];
  topReferrers: { label: string; count: number }[];
  topCampaigns: { label: string; count: number }[];
};

export type DayPoint = { day: string; pageviews: number; visitors: number };

export type AnalyticsSummary = {
  day: string;
  h24: WindowStats;
  d7: WindowStats;
  d30: WindowStats;
  days: DayPoint[];
};

export function summarize(counters: CounterRow[], visitors: VisitorRow[], now: Date): AnalyticsSummary {
  const today = now.toISOString().slice(0, 10);
  const start24 = now.getTime() - 24 * 60 * 60 * 1000;
  const day7 = shiftDay(today, -6);
  const day30 = shiftDay(today, -29);
  const visitorByDay = new Map(visitors.map((row) => [row.day, row.count]));

  const in24 = counters.filter((row) => bucketStart(row.day, row.hour) >= start24 && bucketStart(row.day, row.hour) <= now.getTime());
  const in7 = counters.filter((row) => row.day >= day7 && row.day <= today);
  const in30 = counters.filter((row) => row.day >= day30 && row.day <= today);

  const days: DayPoint[] = [];
  for (let offset = 29; offset >= 0; offset -= 1) {
    const day = shiftDay(today, -offset);
    const pageviews = in30
      .filter((row) => row.day === day && row.kind === "pageview")
      .reduce((sum, row) => sum + row.count, 0);
    days.push({ day, pageviews, visitors: visitorByDay.get(day) ?? 0 });
  }

  return {
    day: today,
    h24: windowStats(in24, visitorByDay.get(today) ?? 0),
    d7: windowStats(in7, sumVisitors(visitorByDay, day7, today)),
    d30: windowStats(in30, sumVisitors(visitorByDay, day30, today)),
    days,
  };
}

function windowStats(rows: CounterRow[], visitors: number): WindowStats {
  const sum = (kind: string) => rows.filter((row) => row.kind === kind).reduce((total, row) => total + row.count, 0);
  const pageviews = rows.filter((row) => row.kind === "pageview");
  return {
    pageviews: sum("pageview"),
    visitors,
    started: sum("started"),
    completed: sum("completed"),
    shared: sum("shared"),
    mobile: pageviews.filter((row) => row.device === "mobile").reduce((total, row) => total + row.count, 0),
    desktop: pageviews.filter((row) => row.device === "desktop").reduce((total, row) => total + row.count, 0),
    topPages: top(pageviews, (row) => row.path || "/"),
    topReferrers: top(pageviews, (row) => row.referrerHost || "suora"),
    topCampaigns: top(
      pageviews.filter((row) => row.utmSource || row.utmCampaign),
      (row) => [row.utmSource, row.utmMedium, row.utmCampaign].filter(Boolean).join(" / ") || "—",
    ),
  };
}

function top(rows: CounterRow[], labelOf: (row: CounterRow) => string): { label: string; count: number }[] {
  const totals = new Map<string, number>();
  for (const row of rows) {
    const label = labelOf(row);
    totals.set(label, (totals.get(label) ?? 0) + row.count);
  }
  return [...totals.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "fi"))
    .slice(0, 8);
}

function sumVisitors(byDay: Map<string, number>, from: string, to: string): number {
  let total = 0;
  for (const [day, count] of byDay) {
    if (day >= from && day <= to) total += count;
  }
  return total;
}

function bucketStart(day: string, hour: number): number {
  return Date.parse(`${day}T${String(hour).padStart(2, "0")}:00:00.000Z`);
}

function shiftDay(day: string, offset: number): string {
  const date = new Date(`${day}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}
