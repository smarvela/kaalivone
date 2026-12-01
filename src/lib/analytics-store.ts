import { randomBytes } from "node:crypto";
import { dailyVisitorHash, type StoredEvent } from "./analytics";
import { summarize, type AnalyticsSummary, type CounterRow } from "./analytics-summary";
import { getPrisma } from "./prisma";

const memorySalts = new Map<string, string>();
let saltSweepDay = "";

/** Persist one aggregated event. No-op when DATABASE_URL is unset. Never logs the IP, salt, or hash. */
export async function recordAnalytics(event: StoredEvent, ip: string | null, now = new Date()): Promise<void> {
  const prisma = getPrisma();
  if (!prisma) return;
  const day = now.toISOString().slice(0, 10);
  const hour = now.getUTCHours();
  try {
    await prisma.analyticsCounter.upsert({
      where: {
        day_hour_kind_path_referrerHost_utmSource_utmMedium_utmCampaign_device: {
          day,
          hour,
          kind: event.kind,
          path: event.path,
          referrerHost: event.referrerHost,
          utmSource: event.utmSource,
          utmMedium: event.utmMedium,
          utmCampaign: event.utmCampaign,
          device: event.device,
        },
      },
      create: {
        day,
        hour,
        kind: event.kind,
        path: event.path,
        referrerHost: event.referrerHost,
        utmSource: event.utmSource,
        utmMedium: event.utmMedium,
        utmCampaign: event.utmCampaign,
        device: event.device,
        count: 1,
      },
      update: { count: { increment: 1 } },
    });
    if (ip) {
      const salt = await saltForDay(day);
      const visitorHash = dailyVisitorHash(ip, salt);
      await prisma.analyticsVisitor.createMany({
        data: [{ day, visitorHash }],
        skipDuplicates: true,
      });
    }
    if (saltSweepDay !== day) {
      saltSweepDay = day;
      const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      await prisma.analyticsSalt.deleteMany({ where: { day: { lt: yesterday } } });
    }
  } catch {
    console.error("Analytics write failed");
  }
}

export async function loadAnalyticsSummary(now = new Date()): Promise<AnalyticsSummary> {
  const empty = summarize([], [], now);
  const prisma = getPrisma();
  if (!prisma) return empty;
  const since = new Date(now.getTime() - 31 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  try {
    const [counters, grouped] = await Promise.all([
      prisma.analyticsCounter.findMany({ where: { day: { gte: since } } }),
      prisma.analyticsVisitor.groupBy({
        by: ["day"],
        where: { day: { gte: since } },
        _count: { visitorHash: true },
      }),
    ]);
    const rows: CounterRow[] = counters.map((row) => ({
      day: row.day,
      hour: row.hour,
      kind: row.kind,
      path: row.path,
      referrerHost: row.referrerHost,
      utmSource: row.utmSource,
      utmMedium: row.utmMedium,
      utmCampaign: row.utmCampaign,
      device: row.device,
      count: row.count,
    }));
    return summarize(
      rows,
      grouped.map((row) => ({ day: row.day, count: row._count.visitorHash })),
      now,
    );
  } catch {
    console.error("Analytics read failed");
    return empty;
  }
}

async function saltForDay(day: string): Promise<string> {
  const cached = memorySalts.get(day);
  if (cached) return cached;
  const prisma = getPrisma();
  if (!prisma) {
    const local = randomBytes(32).toString("hex");
    memorySalts.set(day, local);
    return local;
  }
  const existing = await prisma.analyticsSalt.findUnique({ where: { day } });
  if (existing) {
    memorySalts.set(day, existing.salt);
    return existing.salt;
  }
  const salt = randomBytes(32).toString("hex");
  try {
    await prisma.analyticsSalt.create({ data: { day, salt } });
    memorySalts.set(day, salt);
    return salt;
  } catch {
    const again = await prisma.analyticsSalt.findUnique({ where: { day } });
    if (!again) throw new Error("salt unavailable");
    memorySalts.set(day, again.salt);
    return again.salt;
  }
}
