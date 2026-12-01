"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { buildBeaconBody, sendBeacon } from "@/lib/beacon";

export function Analytics() {
  const pathname = usePathname();
  const search = useSearchParams();
  useEffect(() => {
    sendBeacon(
      buildBeaconBody({
        kind: "pageview",
        path: pathname || "/",
        referrer: document.referrer,
        utmSource: search.get("utm_source"),
        utmMedium: search.get("utm_medium"),
        utmCampaign: search.get("utm_campaign"),
      }),
    );
  }, [pathname, search]);
  return null;
}
