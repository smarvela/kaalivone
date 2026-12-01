import { describe, expect, it } from "vitest";
import { normaliseChoice } from "./choices";

describe("normaliseChoice", () => {
  it("keeps the official marks and does not collapse blanks into a vote", () => {
    expect(normaliseChoice(" Jaa ")).toBe("jaa");
    expect(normaliseChoice("Ei")).toBe("ei");
    expect(normaliseChoice("Poissa")).toBe("poissa");
    expect(normaliseChoice("Tyhjä")).toBe("tyhja");
    expect(normaliseChoice("Tyhjiä")).toBe("tyhja");
    expect(normaliseChoice("kutsuttu")).toBe("muu");
  });
});
