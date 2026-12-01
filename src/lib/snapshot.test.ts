import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { curatedVotes } from "../../content/curated-votes";
import type { Dataset } from "./types";

const snapshot = JSON.parse(readFileSync(new URL("../../data/snapshot.json", import.meta.url), "utf8")) as Dataset;
const choices = new Set(["jaa", "ei", "tyhja", "poissa", "muu"]);

describe("committed snapshot", () => {
  it("contains every reviewed card and only those cards", () => {
    expect(snapshot.voteCount).toBe(curatedVotes.length);
    expect(snapshot.votes.map((vote) => vote.aanestysId).sort((a, b) => a - b)).toEqual(
      curatedVotes.map((vote) => vote.aanestysId).sort((a, b) => a - b),
    );
  });

  it("keeps official captions and closed ballot marks", () => {
    expect(snapshot.mpCount).toBeGreaterThanOrEqual(190);
    expect(snapshot.mpCount).toBeLessThanOrEqual(200);
    const byId = new Map(curatedVotes.map((vote) => [vote.aanestysId, vote]));
    let ballots = 0;
    for (const vote of snapshot.votes) {
      const card = byId.get(vote.aanestysId);
      expect(card).toBeTruthy();
      expect(vote.titleFi).toBe(card?.expectTitle);
      expect(vote.reviewed).toBe(true);
      expect(vote.votePageUrl.startsWith("https://www.eduskunta.fi/")).toBe(true);
      for (const ballot of Object.values(vote.ballots)) {
        expect(choices.has(ballot.choice)).toBe(true);
        ballots += 1;
      }
    }
    expect(ballots).toBe(snapshot.ballotCount);
    expect(snapshot.attribution).toMatch(/CC Nimeä 4\.0/);
  });
});
