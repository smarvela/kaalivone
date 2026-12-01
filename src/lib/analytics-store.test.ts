import { afterEach, describe, expect, it } from "vitest";
import { recordAnalytics } from "./analytics-store";

describe("recordAnalytics", () => {
  const previous = process.env.DATABASE_URL;

  afterEach(() => {
    if (previous === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previous;
  });

  it("returns without touching a database when DATABASE_URL is missing", async () => {
    delete process.env.DATABASE_URL;
    await expect(
      recordAnalytics(
        {
          kind: "pageview",
          path: "/",
          referrerHost: "",
          utmSource: "",
          utmMedium: "",
          utmCampaign: "",
          device: "desktop",
        },
        "203.0.113.9",
      ),
    ).resolves.toBeUndefined();
  });
});