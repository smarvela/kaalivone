import { createHash, randomBytes } from "node:crypto";
import {
  analyticsRateLimiter,
  clientIp,
  deviceClass,
  isBot,
  parseBeacon,
  privacyOptOut,
  type StoredEvent,
} from "@/lib/analytics";
import { recordAnalytics } from "@/lib/analytics-store";

const rateSalt = randomBytes(16).toString("hex");

export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  try {
    const declared = Number(request.headers.get("content-length") || "0");
    if (Number.isFinite(declared) && declared > 1024) return new Response(null, { status: 400 });
    if (privacyOptOut(request.headers.get("dnt"), request.headers.get("sec-gpc"))) {
      return new Response(null, { status: 204 });
    }
    const userAgent = request.headers.get("user-agent") ?? "";
    if (isBot(userAgent)) return new Response(null, { status: 204 });

    const bodyText = await request.text();
    const parsed = parseBeacon(bodyText);
    if (!parsed.ok) return new Response(null, { status: parsed.status });

    const ip = clientIp(request.headers);
    const limiterKey = ip
      ? createHash("sha256").update(rateSalt).update(ip).digest("hex").slice(0, 16)
      : "none";
    if (!analyticsRateLimiter.allow(limiterKey, Date.now())) return new Response(null, { status: 204 });

    const event: StoredEvent = { ...parsed.event, device: deviceClass(userAgent) };
    await recordAnalytics(event, ip);
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 204 });
  }
}
