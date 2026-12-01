import { describe, expect, it } from "vitest";
import { curatedVotes } from "../../content/curated-votes";

const themes = new Set([
  "talous",
  "sosiaaliturva",
  "asuminen",
  "ilmasto",
  "tyo",
  "koulutus",
  "maahanmuutto",
  "raja",
  "sote",
  "oikeudet",
  "puolustus",
  "paihteet",
  "energia",
]);

describe("reviewed cards", () => {
  it("ships a reviewed set inside the planned range", () => {
    expect(curatedVotes.length).toBeGreaterThanOrEqual(25);
    expect(curatedVotes.length).toBeLessThanOrEqual(35);
    const ids = curatedVotes.map((vote) => vote.aanestysId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("states Jaa and Ei from the official caption and links to eduskunta.fi", () => {
    for (const vote of curatedVotes) {
      expect(vote.reviewed).toBe(true);
      expect(vote.questionFi.length).toBeGreaterThan(20);
      expect(vote.jaaMeansFi.startsWith("Jaa")).toBe(true);
      expect(vote.eiMeansFi.startsWith("Ei")).toBe(true);
      expect(vote.expectTitle.length).toBeGreaterThan(5);
      expect(vote.verifiedPageUrl.startsWith("https://www.eduskunta.fi/")).toBe(true);
      expect(themes.has(vote.theme)).toBe(true);
      expect(vote.backgroundFi).toContain(vote.expectTitle);
    }
  });
});
