export type BeaconKind = "pageview" | "started" | "completed" | "shared";

/** Build the only payload the browser is allowed to send. No answers, no fragment. */
export function buildBeaconBody(input: {
  kind: BeaconKind;
  path: string;
  referrer?: string;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
}): string {
  const path = input.path.split("#")[0]?.split("?")[0] || "/";
  const body: { t: BeaconKind; p: string; ref?: string; utm?: { source?: string; medium?: string; campaign?: string } } = {
    t: input.kind,
    p: path,
  };
  const host = input.referrer ? referrerHost(input.referrer) : "";
  if (host) body.ref = host;
  const utm: { source?: string; medium?: string; campaign?: string } = {};
  if (input.utmSource) utm.source = input.utmSource;
  if (input.utmMedium) utm.medium = input.utmMedium;
  if (input.utmCampaign) utm.campaign = input.utmCampaign;
  if (Object.keys(utm).length > 0) body.utm = utm;
  return JSON.stringify(body);
}

export function sendBeacon(body: string): void {
  if (typeof window === "undefined") return;
  if (analyticsBlocked()) return;
  try {
    const blob = new Blob([body], { type: "application/json" });
    if (typeof navigator.sendBeacon === "function" && navigator.sendBeacon("/api/e", blob)) return;
    void fetch("/api/e", {
      method: "POST",
      body,
      headers: { "content-type": "application/json" },
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // Analytics must not break the page.
  }
}

export function beaconOnce(kind: Exclude<BeaconKind, "pageview">, path: string): void {
  try {
    const key = `kaalivone.funnel.${kind}`;
    if (sessionStorage.getItem(key) === "1") return;
    sessionStorage.setItem(key, "1");
  } catch {
    // If the flag cannot be kept, still send this one event.
  }
  sendBeacon(buildBeaconBody({ kind, path }));
}

function analyticsBlocked(): boolean {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  const tracked = window as Window & { doNotTrack?: string };
  if (nav.doNotTrack === "1" || tracked.doNotTrack === "1") return true;
  return nav.globalPrivacyControl === true;
}

function referrerHost(value: string): string {
  try {
    return new URL(value).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}
