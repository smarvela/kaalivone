import claimsJson from "../../content/ai-claims.json";
import snapshotJson from "../../data/snapshot.json";
import type { AiClaimFile } from "./claims";
import { getPrisma } from "./prisma";
import type { Dataset, StoredBallot, VoteRecord } from "./types";

const claimsFile = claimsJson as AiClaimFile;

const snapshot = snapshotJson as Dataset;

function isChoice(value: string): value is StoredBallot["choice"] {
  return value === "jaa" || value === "ei" || value === "tyhja" || value === "poissa" || value === "muu";
}

async function loadFromDatabase(): Promise<Dataset | null> {
  const prisma = getPrisma();
  if (!prisma) return null;
  const voteCount = await prisma.vote.count();
  if (voteCount === 0) return null;
  const [mps, votes, latest] = await Promise.all([
    prisma.mp.findMany({ orderBy: [{ lastName: "asc" }, { firstName: "asc" }] }),
    prisma.vote.findMany({
      include: { card: true, ballots: true },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.ingestRun.findFirst({ orderBy: { id: "desc" } }),
  ]);

  const voteRecords: VoteRecord[] = [];
  for (const vote of votes) {
    if (!vote.card?.reviewed) continue;
    const ballots: VoteRecord["ballots"] = {};
    for (const ballot of vote.ballots) {
      if (!isChoice(ballot.choice)) continue;
      ballots[String(ballot.henkiloNro)] = { choice: ballot.choice, partyCode: ballot.partyCode };
    }
    voteRecords.push({
      aanestysId: vote.aanestysId,
      slug: vote.slug,
      sortOrder: vote.sortOrder,
      theme: vote.card.theme,
      questionFi: vote.card.questionFi,
      backgroundFi: vote.card.backgroundFi,
      jaaMeansFi: vote.card.jaaMeansFi,
      eiMeansFi: vote.card.eiMeansFi,
      keywordsFi: vote.card.keywordsFi,
      reviewed: true,
      reviewedOn: vote.card.reviewedOn,
      titleFi: vote.titleFi,
      titleSv: vote.titleSv,
      itemTitle: vote.itemTitle,
      matterId: vote.matterId,
      stage: vote.stage,
      sessionYear: vote.sessionYear,
      sessionNumber: vote.sessionNumber,
      voteNumber: vote.voteNumber,
      votedOn: vote.votedOn,
      votedAtRaw: vote.votedAtRaw,
      sessionPvmRaw: vote.sessionPvmRaw,
      jaaCount: vote.jaaCount,
      eiCount: vote.eiCount,
      abstainCount: vote.abstainCount,
      absentCount: vote.absentCount,
      votePageUrl: vote.votePageUrl,
      minutesUrl: vote.minutesUrl,
      matterUrl: vote.matterUrl,
      apiUrl: vote.apiUrl,
      ballotsApiUrl: vote.ballotsApiUrl,
      ballots,
    });
  }

  const ballotCount = voteRecords.reduce((sum, vote) => sum + Object.keys(vote.ballots).length, 0);
  return {
    generatedAt: latest?.finishedAt?.toISOString() ?? snapshot.generatedAt,
    attribution: snapshot.attribution,
    licenseName: snapshot.licenseName,
    licenseUrl: snapshot.licenseUrl,
    licenseSourceUrl: snapshot.licenseSourceUrl,
    sourcePortal: snapshot.sourcePortal,
    mpCount: mps.length,
    voteCount: voteRecords.length,
    ballotCount,
    mps: mps.map((mp) => ({
      henkiloNro: mp.henkiloNro,
      firstName: mp.firstName,
      lastName: mp.lastName,
      callingName: mp.callingName,
      partyCode: mp.partyCode,
      partyName: mp.partyName,
      constituency: mp.constituency,
      seatNumber: mp.seatNumber,
      isMinister: mp.isMinister,
      sourceUrl: mp.sourceUrl,
    })),
    votes: voteRecords,
  };
}

function attachClaims(data: Dataset): Dataset {
  const byId = new Map(claimsFile.items.map((item) => [item.aanestysId, item]));
  return {
    ...data,
    votes: data.votes.map((vote) => ({ ...vote, ai: byId.get(vote.aanestysId) ?? null })),
  };
}

export async function getDataset(): Promise<Dataset> {
  if (!process.env.DATABASE_URL) return attachClaims(snapshot);
  try {
    const fromDb = await loadFromDatabase();
    if (
      fromDb &&
      fromDb.voteCount >= snapshot.voteCount &&
      fromDb.generatedAt >= snapshot.generatedAt
    ) {
      return attachClaims(fromDb);
    }
  } catch (error) {
    console.error("Database unavailable, using the snapshot.", error);
  }
  return attachClaims(snapshot);
}

export function getSnapshot(): Dataset {
  return attachClaims(snapshot);
}
