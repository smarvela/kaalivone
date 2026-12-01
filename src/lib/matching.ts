/**
 * Kaalivone matching.
 *
 * Agreement on a vote where both the user and the MP cast Jaa or Ei is 1
 * when the choices match and 0 when they differ. An important vote has
 * weight 2; otherwise the weight is 1. A decisive mark does not change
 * the weight. It only moves an MP who cast the opposite Jaa/Ei into the
 * excluded list.
 *
 * Poissa, tyhjä, a missing row and any unrecognised mark are not
 * agreement and are not in the score denominator. They do lower coverage,
 * which is present answers divided by the votes the user answered
 * (skips are not answers).
 *
 * An absence or abstention on a decisive vote does not exclude the MP:
 * they did not vote the other way.
 */

export const IMPORTANT_WEIGHT = 2;
export const NORMAL_WEIGHT = 1;
export const LOW_COVERAGE_RATIO = 0.5;

export type Cast = "jaa" | "ei";
export type BallotChoice = Cast | "tyhja" | "poissa" | "muu";
export type UserChoice = Cast | "skip";

export type UserAnswer = {
  choice: UserChoice;
  important: boolean;
  decisive: boolean;
};

export type VoteBallots = {
  aanestysId: number;
  ballots: Readonly<Record<string, BallotChoice | { choice: BallotChoice }>>;
};

export type MpScore = {
  henkiloNro: number;
  /** Weighted agreement / weight of votes where the MP was present. Null when there is nothing to compare. */
  score: number | null;
  weightedAgreement: number;
  weightTotal: number;
  /** Votes where the user answered and the MP cast Jaa or Ei. */
  present: number;
  /** Votes the user answered with Jaa or Ei. Skips are excluded. */
  answered: number;
  /** present / answered. Null when the user answered nothing. */
  coverage: number | null;
  lowCoverage: boolean;
  excluded: boolean;
  /** Vote ids where a decisive answer and the MP's cast differed. */
  exclusions: number[];
};

export function ballotChoice(
  value: BallotChoice | { choice: BallotChoice } | undefined,
): BallotChoice | undefined {
  if (!value) return undefined;
  return typeof value === "string" ? value : value.choice;
}

export function isCast(choice: BallotChoice | undefined): choice is Cast {
  return choice === "jaa" || choice === "ei";
}

export function weightOf(answer: UserAnswer): number {
  return answer.important ? IMPORTANT_WEIGHT : NORMAL_WEIGHT;
}

export function scoreMp(
  henkiloNro: number,
  votes: readonly VoteBallots[],
  answers: Readonly<Record<number, UserAnswer | undefined>>,
): MpScore {
  let weightedAgreement = 0;
  let weightTotal = 0;
  let present = 0;
  let answered = 0;
  const exclusions: number[] = [];

  for (const vote of votes) {
    const answer = answers[vote.aanestysId];
    if (!answer || answer.choice === "skip") continue;
    answered += 1;
    const cast = ballotChoice(vote.ballots[String(henkiloNro)]);
    if (!isCast(cast)) continue;
    present += 1;
    const weight = weightOf(answer);
    weightTotal += weight;
    if (cast === answer.choice) {
      weightedAgreement += weight;
    } else if (answer.decisive) {
      exclusions.push(vote.aanestysId);
    }
  }

  const score = weightTotal > 0 ? weightedAgreement / weightTotal : null;
  const coverage = answered > 0 ? present / answered : null;
  return {
    henkiloNro,
    score,
    weightedAgreement,
    weightTotal,
    present,
    answered,
    coverage,
    lowCoverage: coverage !== null && coverage < LOW_COVERAGE_RATIO,
    excluded: exclusions.length > 0,
    exclusions,
  };
}

export function percent(score: number): number {
  return Math.round(score * 100);
}

export type RankedGroup = "ranked" | "excluded" | "uncompared";

export function isComparable(score: MpScore): boolean {
  return score.score !== null;
}

export function groupOf(score: MpScore): RankedGroup {
  if (score.excluded) return "excluded";
  if (!isComparable(score)) return "uncompared";
  return "ranked";
}

export function sortRanked(scores: readonly MpScore[], nameOf: (id: number) => string): MpScore[] {
  return [...scores].sort((a, b) => {
    const as = a.score ?? -1;
    const bs = b.score ?? -1;
    if (bs !== as) return bs - as;
    const ac = a.coverage ?? -1;
    const bc = b.coverage ?? -1;
    if (bc !== ac) return bc - ac;
    if (b.present !== a.present) return b.present - a.present;
    return nameOf(a.henkiloNro).localeCompare(nameOf(b.henkiloNro), "fi");
  });
}
