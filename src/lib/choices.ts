import type { BallotChoice } from "./types";

/** Map an Eduskunta roll-call mark to a closed set. Unknown marks stay visible as "muu". */
export function normaliseChoice(raw: string): BallotChoice {
  const value = raw.trim().toLocaleLowerCase("fi");
  if (value === "jaa") return "jaa";
  if (value === "ei") return "ei";
  if (value === "poissa") return "poissa";
  if (value === "tyhjä" || value === "tyhjaa" || value === "tyhja" || value === "tyhjää" || value === "tyhjiä") {
    return "tyhja";
  }
  return "muu";
}
