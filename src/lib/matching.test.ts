import { describe, expect, it } from "vitest";
import {
  groupOf,
  IMPORTANT_WEIGHT,
  LOW_COVERAGE_RATIO,
  NORMAL_WEIGHT,
  percent,
  scoreMp,
  sortRanked,
  type UserAnswer,
  type VoteBallots,
} from "./matching";

const jaa = (important = false, decisive = false): UserAnswer => ({
  choice: "jaa",
  important,
  decisive,
});
const ei = (important = false, decisive = false): UserAnswer => ({
  choice: "ei",
  important,
  decisive,
});
const skip = (): UserAnswer => ({ choice: "skip", important: false, decisive: false });

function vote(id: number, ballots: VoteBallots["ballots"]): VoteBallots {
  return { aanestysId: id, ballots };
}

describe("scoreMp", () => {
  it("scores full agreement as 1 and disagreement as 0", () => {
    const votes = [
      vote(1, { "1": "jaa", "2": "ei" }),
      vote(2, { "1": "ei", "2": "ei" }),
    ];
    const answers = { 1: jaa(), 2: ei() };
    const same = scoreMp(1, votes, answers);
    const other = scoreMp(2, votes, answers);
    expect(same.score).toBe(1);
    expect(same.present).toBe(2);
    expect(same.answered).toBe(2);
    expect(same.coverage).toBe(1);
    expect(other.score).toBe(0.5);
    expect(other.weightedAgreement).toBe(1);
    expect(other.weightTotal).toBe(2);
  });

  it("doubles the weight of an important vote", () => {
    const votes = [vote(1, { "1": "jaa" }), vote(2, { "1": "jaa" })];
    const answers = { 1: jaa(true), 2: ei() };
    const score = scoreMp(1, votes, answers);
    expect(IMPORTANT_WEIGHT).toBe(2);
    expect(NORMAL_WEIGHT).toBe(1);
    expect(score.weightedAgreement).toBe(2);
    expect(score.weightTotal).toBe(3);
    expect(score.score).toBeCloseTo(2 / 3);
    expect(percent(score.score ?? 0)).toBe(67);
  });

  it("ignores skipped votes", () => {
    const votes = [vote(1, { "1": "jaa" }), vote(2, { "1": "ei" })];
    const score = scoreMp(1, [votes[0], votes[1]], { 1: jaa(), 2: skip() });
    expect(score.answered).toBe(1);
    expect(score.present).toBe(1);
    expect(score.score).toBe(1);
  });

  it("does not treat absence or abstention as agreement and lowers coverage", () => {
    const votes = [
      vote(1, { "1": "jaa", "2": "poissa", "3": "tyhja" }),
      vote(2, { "1": "jaa", "2": "jaa", "3": "jaa" }),
      vote(3, { "2": "muu" }),
    ];
    const answers = { 1: jaa(), 2: jaa(), 3: jaa() };
    const present = scoreMp(1, votes, answers);
    const absent = scoreMp(2, votes, answers);
    const abstain = scoreMp(3, votes, answers);
    expect(present.score).toBe(1);
    expect(present.present).toBe(2);
    expect(present.coverage).toBeCloseTo(2 / 3);
    expect(absent.score).toBe(1);
    expect(absent.present).toBe(1);
    expect(absent.coverage).toBeCloseTo(1 / 3);
    expect(absent.lowCoverage).toBe(true);
    expect(abstain.present).toBe(1);
    expect(abstain.weightedAgreement).toBe(1);
    expect(abstain.lowCoverage).toBe(absent.coverage! < LOW_COVERAGE_RATIO);
    expect(LOW_COVERAGE_RATIO).toBe(0.5);
  });

  it("excludes an MP who voted the other way on a decisive vote", () => {
    const votes = [vote(1, { "1": "ei", "2": "jaa", "3": "poissa", "4": "tyhja" })];
    const answers = { 1: jaa(false, true) };
    expect(scoreMp(1, votes, answers).excluded).toBe(true);
    expect(scoreMp(1, votes, answers).exclusions).toEqual([1]);
    expect(scoreMp(1, votes, answers).score).toBe(0);
    expect(scoreMp(2, votes, answers).excluded).toBe(false);
    expect(scoreMp(2, votes, answers).score).toBe(1);
    const away = scoreMp(3, votes, answers);
    const blank = scoreMp(4, votes, answers);
    expect(away.excluded).toBe(false);
    expect(blank.excluded).toBe(false);
    expect(away.score).toBeNull();
    expect(blank.present).toBe(0);
    expect(groupOf(away)).toBe("uncompared");
    expect(groupOf(scoreMp(1, votes, answers))).toBe("excluded");
  });

  it("lets a vote be both important and decisive", () => {
    const votes = [vote(7, { "1": "ei" }), vote(8, { "1": "jaa" })];
    const answers = { 7: jaa(true, true), 8: jaa() };
    const score = scoreMp(1, votes, answers);
    expect(score.excluded).toBe(true);
    expect(score.weightTotal).toBe(3);
    expect(score.weightedAgreement).toBe(1);
    expect(score.score).toBeCloseTo(1 / 3);
  });

  it("does not exclude anyone when the user skipped a decisive flag on an unanswered vote", () => {
    const votes = [vote(1, { "1": "ei" })];
    const score = scoreMp(1, votes, { 1: { choice: "skip", important: true, decisive: true } });
    expect(score.answered).toBe(0);
    expect(score.excluded).toBe(false);
    expect(score.score).toBeNull();
  });

  it("sorts by score, then coverage, then name", () => {
    const votes = [vote(1, { "1": "jaa", "2": "jaa", "3": "poissa" }), vote(2, { "1": "ei", "2": "jaa", "3": "jaa" })];
    const answers = { 1: jaa(), 2: jaa() };
    const scores = [1, 2, 3].map((id) => scoreMp(id, votes, answers));
    const names: Record<number, string> = { 1: "Mäkinen", 2: "Aalto", 3: "Öhman" };
    const ranked = sortRanked(
      scores.filter((s) => groupOf(s) === "ranked"),
      (id) => names[id] ?? "",
    );
    expect(ranked.map((s) => s.henkiloNro)).toEqual([2, 3, 1]);
    expect(ranked[0].score).toBe(1);
    expect(ranked[0].coverage).toBe(1);
    expect(ranked[2].score).toBe(0.5);
  });
});
