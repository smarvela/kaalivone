import { createHash, timingSafeEqual } from "node:crypto";

export const MAX_BODY_BYTES = 1024;
export const EVENT_KINDS = ["pageview", "started", "completed", "shared"] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

export const ALLOWED_PATHS = ["/", "/aanesta", "/tulokset", "/menetelma", "/lahteet", "/tilastot"] as const;

/** Fields that may be stored. Anything else in a beacon is rejected. */
export type StoredEvent = {
  kind: EventKind;
  path: string;
  referrerHost: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  device: "mobile" | "desktop";
};

const STORED_KEYS: (keyof StoredEvent)[] = [
  "kind",
  "path",
  "referrerHost",
  "utmSource",
  "utmMedium",
  "utmCampaign",
  "device",
];

const TOP_KEYS = new Set(["t", "p", "ref", "utm"]);
const UTM_KEYS = new Set(["source", "medium", "campaign"]);
const FORBIDDEN = new Set([
  "answer",
  "answers",
  "ballot",
  "choice",
  "choices",
  "decisive",
  "fragment",
  "hash",
  "important",
  "jaa",
  "ei",
  "mp",
  "ranking",
  "rankings",
  "score",
  "selection",
  "selections",
  "v",
  "weight",
  "weights",
]);

const ANSWER_CODEC = /^\d+\.[jes][0-3](?:,\d+\.[jes][0-3])*$/;
const UTM_VALUE = /^[A-Za-z0-9._-]{1,40}$/;

const BOT =
  /(bot|crawler|crawl|spider|slurp|facebookexternal|embedly|quora link|pinterest|redditbot|whatsapp|telegram|slackbot|discordbot|linkedinbot|twitterbot|headless|lighthouse|wget|curl\/|python-requests|go-http-client|axios|petalbot|semrush|ahrefs|mj12bot|dotbot|applebot|bingpreview|ia_archiver)/i;

export type ParseResult = { ok: true; event: Omit<StoredEvent, "device"> } | { ok: false; status: 400; reason: string };

export function storedEventKeys(): string[] {
  return [...STORED_KEYS];
}

export function privacyOptOut(dnt: string | null, gpc: string | null): boolean {
  return dnt === "1" || gpc === "1";
}

export function isBot(userAgent: string): boolean {
  if (!userAgent.trim()) return false;
  return BOT.test(userAgent);
}

export function deviceClass(userAgent: string): "mobile" | "desktop" {
  if (/mobile|android|iphone|ipod|ipad|webos|blackberry|opera mini|iemobile/i.test(userAgent)) return "mobile";
  return "desktop";
}

export function clientIp(headers: Headers): string | null {
  const forwarded = headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim() ?? "";
  if (isIp(first)) return first;
  const real = headers.get("x-real-ip")?.trim() ?? "";
  if (isIp(real)) return real;
  return null;
}

export function dailyVisitorHash(ip: string, salt: string): string {
  return createHash("sha256").update(`${salt}|${ip}`).digest("hex").slice(0, 32);
}

export function secretsMatch(provided: string, expected: string): boolean {
  const left = createHash("sha256").update(provided).digest();
  const right = createHash("sha256").update(expected).digest();
  return timingSafeEqual(left, right);
}

export function parseBeacon(bodyText: string): ParseResult {
  if (bodyText.length === 0 || bodyText.length > MAX_BODY_BYTES) {
    return { ok: false, status: 400, reason: "size" };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(bodyText);
  } catch {
    return { ok: false, status: 400, reason: "json" };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, status: 400, reason: "shape" };
  }
  if (containsForbidden(parsed)) return { ok: false, status: 400, reason: "forbidden" };
  const record = parsed as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (!TOP_KEYS.has(key)) return { ok: false, status: 400, reason: "key" };
  }
  if (typeof record.t !== "string" || !EVENT_KINDS.includes(record.t as EventKind)) {
    return { ok: false, status: 400, reason: "kind" };
  }
  if (typeof record.p !== "string") return { ok: false, status: 400, reason: "path" };

  const fromPath = splitPath(record.p);
  if (!fromPath) return { ok: false, status: 400, reason: "path" };

  const utm = { ...fromPath.utm };
  if (record.utm !== undefined) {
    if (!record.utm || typeof record.utm !== "object" || Array.isArray(record.utm)) {
      return { ok: false, status: 400, reason: "utm" };
    }
    const utmRecord = record.utm as Record<string, unknown>;
    for (const key of Object.keys(utmRecord)) {
      if (!UTM_KEYS.has(key)) return { ok: false, status: 400, reason: "utm" };
    }
    const picked = pickUtm(utmRecord);
    if (!picked) return { ok: false, status: 400, reason: "utm" };
    Object.assign(utm, picked);
  }

  let referrerHost = "";
  if (record.ref !== undefined) {
    if (typeof record.ref !== "string") return { ok: false, status: 400, reason: "ref" };
    referrerHost = referrerHostname(record.ref);
  }

  return {
    ok: true,
    event: {
      kind: record.t as EventKind,
      path: fromPath.path,
      referrerHost,
      utmSource: utm.source ?? "",
      utmMedium: utm.medium ?? "",
      utmCampaign: utm.campaign ?? "",
    },
  };
}

export function createRateLimiter(limit: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  return {
    allow(key: string, now: number): boolean {
      const recent = (hits.get(key) ?? []).filter((stamp) => now - stamp < windowMs);
      if (recent.length >= limit) {
        hits.set(key, recent);
        return false;
      }
      recent.push(now);
      hits.set(key, recent);
      return true;
    },
  };
}

export const analyticsRateLimiter = createRateLimiter(40, 60_000);

function containsForbidden(value: unknown, depth = 0): boolean {
  if (depth > 4) return true;
  if (Array.isArray(value)) return value.some((item) => containsForbidden(item, depth + 1));
  if (!value || typeof value !== "object") return false;
  for (const [key, child] of Object.entries(value)) {
    if (FORBIDDEN.has(key.toLowerCase())) return true;
    if (containsForbidden(child, depth + 1)) return true;
  }
  return false;
}

function splitPath(raw: string): { path: string; utm: Partial<Record<"source" | "medium" | "campaign", string>> } | null {
  const withoutHash = raw.split("#")[0] ?? "";
  const [pathname, query = ""] = withoutHash.split("?");
  if (!pathname || !ALLOWED_PATHS.includes(pathname as (typeof ALLOWED_PATHS)[number])) return null;
  const utm: Partial<Record<"source" | "medium" | "campaign", string>> = {};
  if (query) {
    const params = new URLSearchParams(query);
    const source = cleanUtm(params.get("utm_source"));
    const medium = cleanUtm(params.get("utm_medium"));
    const campaign = cleanUtm(params.get("utm_campaign"));
    if (params.get("utm_source") && !source) return null;
    if (params.get("utm_medium") && !medium) return null;
    if (params.get("utm_campaign") && !campaign) return null;
    if (source) utm.source = source;
    if (medium) utm.medium = medium;
    if (campaign) utm.campaign = campaign;
  }
  return { path: pathname, utm };
}

function pickUtm(record: Record<string, unknown>): Partial<Record<"source" | "medium" | "campaign", string>> | null {
  const out: Partial<Record<"source" | "medium" | "campaign", string>> = {};
  for (const key of ["source", "medium", "campaign"] as const) {
    const value = record[key];
    if (value === undefined || value === "") continue;
    if (typeof value !== "string") return null;
    const clean = cleanUtm(value);
    if (!clean) return null;
    out[key] = clean;
  }
  return out;
}

function cleanUtm(value: string | null): string | null {
  if (!value) return null;
  if (!UTM_VALUE.test(value)) return null;
  if (ANSWER_CODEC.test(value)) return null;
  return value;
}

export function referrerHostname(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  try {
    const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const host = new URL(withScheme).hostname.toLowerCase().replace(/^www\./, "");
    if (!host || host.length > 80 || !/^[a-z0-9.-]+$/.test(host)) return "";
    return host;
  } catch {
    return "";
  }
}

function isIp(value: string): boolean {
  if (!value || value.length > 64) return false;
  if (value.includes("%") || value.includes("/")) return false;
  return /^[0-9a-fA-F:.]+$/.test(value);
}
