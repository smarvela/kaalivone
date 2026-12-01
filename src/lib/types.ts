import type { AiClaimRecord } from "./claims";

export type BallotChoice = "jaa" | "ei" | "tyhja" | "poissa" | "muu";

export type MpRecord = {
  henkiloNro: number;
  firstName: string;
  lastName: string;
  callingName: string;
  partyCode: string;
  partyName: string;
  constituency: string | null;
  seatNumber: number | null;
  isMinister: boolean;
  sourceUrl: string;
};

export type StoredBallot = {
  choice: BallotChoice;
  partyCode: string;
};

export type VoteRecord = {
  aanestysId: number;
  slug: string;
  sortOrder: number;
  theme: string;
  questionFi: string;
  backgroundFi: string;
  jaaMeansFi: string;
  eiMeansFi: string;
  keywordsFi: string[];
  reviewed: true;
  reviewedOn: string;
  titleFi: string;
  titleSv: string;
  itemTitle: string;
  matterId: string;
  stage: string;
  sessionYear: number;
  sessionNumber: number;
  voteNumber: number;
  votedOn: string;
  votedAtRaw: string;
  sessionPvmRaw: string;
  jaaCount: number;
  eiCount: number;
  abstainCount: number;
  absentCount: number;
  votePageUrl: string;
  minutesUrl: string;
  matterUrl: string;
  apiUrl: string;
  ballotsApiUrl: string;
  ballots: Record<string, StoredBallot>;
  /** Offline Grok draft, attached at read time from content/ai-claims.json. */
  ai?: AiClaimRecord | null;
};

export type Dataset = {
  generatedAt: string;
  attribution: string;
  licenseName: string;
  licenseUrl: string;
  licenseSourceUrl: string;
  sourcePortal: string;
  mpCount: number;
  voteCount: number;
  ballotCount: number;
  mps: MpRecord[];
  votes: VoteRecord[];
};

export const ATTRIBUTION =
  "Lähde: Eduskunta, avoin data (CC Nimeä 4.0). Aineisto haettu rajapinnasta avoindata.eduskunta.fi.";
