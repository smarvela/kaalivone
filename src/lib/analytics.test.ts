import { describe, expect, it } from "vitest";
import {
  clientIp,
  dailyVisitorHash,
  deviceClass,
  isBot,
  parseBeacon,
  privacyOptOut,
  storedEventKeys,
  createRateLimiter,
} from "./analytics";
import { buildBeaconBody } from "./beacon";
import { summarize } from "./analytics-summary";
import { statsAuthorized } from "./stats-access";

describe("parseBeacon", () => {
  it("keeps a pageview and drops everything that is not on the allowlist", () => {
    const parsed = parseBeacon(
      JSON.stringify({
        t: "pageview",
        p: "/aanesta?utm_source=x&utm_medium=social&utm_campaign=launch&choice=jaa",
        ref: "https://t.co/abc123?q=1",
      }),
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.event).toEqual({
      kind: "pageview",
      path: "/aanesta",
      referrerHost: "t.co",
      utmSource: "x",
      utmMedium: "social",
      utmCampaign: "launch",
    });
    expect(JSON.stringify(parsed.event)).not.toContain("jaa");
    expect(JSON.stringify(parsed.event)).not.toContain("abc123");
    expect(Object.keys(parsed.event).sort()).toEqual(
      ["kind", "path", "referrerHost", "utmCampaign", "utmMedium", "utmSource"].sort(),
    );
  });

  it("strips the URL fragment so an answer hash is never stored", () => {
    const parsed = parseBeacon(JSON.stringify({ t: "pageview", p: "/tulokset#v=51101.j3,53135.e2" }));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.event.path).toBe("/tulokset");
    expect(JSON.stringify(parsed.event)).not.toContain("51101");
    expect(JSON.stringify(parsed.event)).not.toContain("#");
  });

  it("rejects answer, weight, ranking and selection fields", () => {
    const payloads = [
      { t: "pageview", p: "/", answers: { 51101: { choice: "jaa", important: true, decisive: true } } },
      { t: "completed", p: "/tulokset", choice: "ei" },
      { t: "pageview", p: "/", weight: 2 },
      { t: "pageview", p: "/", rankings: ["Orpo"] },
      { t: "shared", p: "/tulokset", hash: "v=51101.j1" },
      { t: "pageview", p: "/", utm: { source: "x", selections: ["jaa"] } },
    ];
    for (const payload of payloads) {
      const parsed = parseBeacon(JSON.stringify(payload));
      expect(parsed.ok).toBe(false);
    }
  });

  it("rejects an answer codec smuggled as a campaign", () => {
    const parsed = parseBeacon(JSON.stringify({ t: "pageview", p: "/", utm: { campaign: "51101.j3" } }));
    expect(parsed.ok).toBe(false);
  });

  it("rejects an unknown path and an oversized body", () => {
    expect(parseBeacon(JSON.stringify({ t: "pageview", p: "/salaisuus" })).ok).toBe(false);
    expect(parseBeacon(JSON.stringify({ t: "pageview", p: "/" + "a".repeat(2000) })).ok).toBe(false);
    expect(parseBeacon("x".repeat(1025)).ok).toBe(false);
  });

  it("stores no user agent, only a device class", () => {
    expect(deviceClass("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)")).toBe("mobile");
    expect(deviceClass("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36")).toBe("desktop");
    expect(storedEventKeys()).not.toContain("userAgent");
    expect(storedEventKeys()).not.toContain("ip");
  });
});

describe("privacy gates", () => {
  it("skips bots and Do Not Track / Global Privacy Control", () => {
    expect(isBot("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)")).toBe(true);
    expect(isBot("Twitterbot/1.0")).toBe(true);
    expect(isBot("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe(false);
    expect(privacyOptOut("1", null)).toBe(true);
    expect(privacyOptOut(null, "1")).toBe(true);
    expect(privacyOptOut("0", "0")).toBe(false);
  });

  it("hashes the address with a daily salt and does not keep the address in the hash", () => {
    const ip = "203.0.113.10";
    const first = dailyVisitorHash(ip, "salt-a");
    expect(first).toBe(dailyVisitorHash(ip, "salt-a"));
    expect(first).not.toBe(dailyVisitorHash(ip, "salt-b"));
    expect(first).not.toContain("203");
    expect(first).not.toContain(ip);
  });

  it("reads an address only as a transient value", () => {
    const headers = new Headers({ "x-forwarded-for": "203.0.113.10, 10.0.0.1" });
    expect(clientIp(headers)).toBe("203.0.113.10");
    expect(clientIp(new Headers())).toBeNull();
  });

  it("rate limits a key without remembering it outside the window", () => {
    const limiter = createRateLimiter(2, 1000);
    expect(limiter.allow("a", 0)).toBe(true);
    expect(limiter.allow("a", 10)).toBe(true);
    expect(limiter.allow("a", 20)).toBe(false);
    expect(limiter.allow("a", 2000)).toBe(true);
  });
});

describe("beacon body", () => {
  it("never includes the fragment or answer fields", () => {
    const body = buildBeaconBody({
      kind: "pageview",
      path: "/tulokset?utm_source=ignore#v=51101.j3",
      referrer: "https://x.com/santtuma/status/1",
      utmSource: "x",
      utmMedium: "social",
    });
    const parsed = JSON.parse(body) as Record<string, unknown>;
    expect(parsed).toEqual({
      t: "pageview",
      p: "/tulokset",
      ref: "x.com",
      utm: { source: "x", medium: "social" },
    });
    expect(body).not.toContain("51101");
    expect(body).not.toContain("santtuma");
    expect(Object.keys(parsed).sort()).toEqual(["p", "ref", "t", "utm"]);
  });
});

describe("summarize", () => {
  it("counts pageviews inside 24 hours and keeps visitors as daily totals", () => {
    const now = new Date("2026-12-01T15:00:00.000Z");
    const summary = summarize(
      [
        row("2026-12-01", 14, "pageview", "/", "x.com", "mobile", 4),
        row("2026-11-30", 10, "pageview", "/aanesta", "t.co", "desktop", 2),
        row("2026-12-01", 12, "started", "/aanesta", "", "mobile", 3),
        row("2026-12-01", 13, "completed", "/tulokset", "", "desktop", 2),
        row("2026-12-01", 13, "shared", "/tulokset", "", "desktop", 1),
      ],
      [
        { day: "2026-12-01", count: 5 },
        { day: "2026-11-30", count: 1 },
      ],
      now,
    );
    expect(summary.h24.pageviews).toBe(4);
    expect(summary.h24.visitors).toBe(5);
    expect(summary.h24.started).toBe(3);
    expect(summary.h24.completed).toBe(2);
    expect(summary.h24.shared).toBe(1);
    expect(summary.h24.mobile).toBe(4);
    expect(summary.h24.topReferrers[0]).toEqual({ label: "x.com", count: 4 });
    expect(summary.d7.pageviews).toBe(6);
    expect(summary.d7.visitors).toBe(6);
    expect(summary.days).toHaveLength(30);
    expect(summary.days.at(-1)).toEqual({ day: "2026-12-01", pageviews: 4, visitors: 5 });
  });
});

describe("stats access", () => {
  it("accepts the query token or the basic password and rejects everything else", () => {
    const token = "s3cret-token";
    const basic = `Basic ${Buffer.from(`tilastot:${token}`).toString("base64")}`;
    expect(statsAuthorized(token, token, null)).toBe(true);
    expect(statsAuthorized(token, undefined, basic)).toBe(true);
    expect(statsAuthorized(token, "wrong", null)).toBe(false);
    expect(statsAuthorized(token, undefined, "Basic bm9wZTpub3Bl")).toBe(false);
    expect(statsAuthorized(undefined, token, null)).toBe(false);
  });
});

function row(
  day: string,
  hour: number,
  kind: string,
  path: string,
  referrerHost: string,
  device: string,
  count: number,
) {
  return {
    day,
    hour,
    kind,
    path,
    referrerHost,
    utmSource: "",
    utmMedium: "",
    utmCampaign: "",
    device,
    count,
  };
}
