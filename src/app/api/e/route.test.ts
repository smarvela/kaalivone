import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/analytics-store", () => ({
  recordAnalytics: vi.fn(),
}));

import { recordAnalytics } from "@/lib/analytics-store";
import { POST } from "./route";

const record = vi.mocked(recordAnalytics);

describe("POST /api/e", () => {
  beforeEach(() => {
    record.mockReset();
    record.mockResolvedValue(undefined);
  });

  it("rejects a payload that contains answers and does not record it", async () => {
    const response = await POST(request({
      t: "pageview",
      p: "/tulokset",
      answers: { 51101: { choice: "jaa", important: true, decisive: true } },
      rankings: ["Aalto-Setälä"],
    }));
    expect(response.status).toBe(400);
    expect(record).not.toHaveBeenCalled();
  });

  it("records only the sanitized event and passes the address separately from the stored fields", async () => {
    const response = await POST(
      request(
        { t: "pageview", p: "/tulokset#v=51101.j3", ref: "https://x.com/post/1", utm: { source: "x" } },
        { "x-forwarded-for": "198.51.100.20", "user-agent": "Mozilla/5.0 (Windows NT 10.0)" },
      ),
    );
    expect(response.status).toBe(204);
    expect(record).toHaveBeenCalledTimes(1);
    const [event, ip] = record.mock.calls[0] as unknown as [Record<string, string>, string];
    expect(event).toEqual({
      kind: "pageview",
      path: "/tulokset",
      referrerHost: "x.com",
      utmSource: "x",
      utmMedium: "",
      utmCampaign: "",
      device: "desktop",
    });
    expect(JSON.stringify(event)).not.toContain("51101");
    expect(JSON.stringify(event)).not.toContain("198.51.100");
    expect(event).not.toHaveProperty("ip");
    expect(ip).toBe("198.51.100.20");
  });

  it("does not record a crawler or a Do Not Track browser", async () => {
    const bot = await POST(request({ t: "pageview", p: "/" }, { "user-agent": "Mozilla/5.0 Googlebot/2.1" }));
    const dnt = await POST(request({ t: "pageview", p: "/" }, { dnt: "1", "user-agent": "Mozilla/5.0" }));
    const gpc = await POST(request({ t: "pageview", p: "/" }, { "sec-gpc": "1", "user-agent": "Mozilla/5.0" }));
    expect(bot.status).toBe(204);
    expect(dnt.status).toBe(204);
    expect(gpc.status).toBe(204);
    expect(record).not.toHaveBeenCalled();
  });
});

function request(body: unknown, headers: Record<string, string> = {}): Request {
  const text = JSON.stringify(body);
  return new Request("http://localhost/api/e", {
    method: "POST",
    body: text,
    headers: { "content-type": "application/json", "content-length": String(text.length), ...headers },
  });
}
