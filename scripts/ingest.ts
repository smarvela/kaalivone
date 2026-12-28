import { writeFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { curatedVotes, type CuratedVote } from "../content/curated-votes";
import { normaliseChoice } from "../src/lib/choices";
import {
  eduskuntadataUrl,
  parseEduskuntadataHtml,
  parsePtkVote,
  validateSecondaryBallots,
} from "../src/lib/eduskuntadata";
import { ATTRIBUTION } from "../src/lib/types";
import type { BallotChoice, Dataset, MpRecord, StoredBallot, VoteRecord } from "../src/lib/types";
import { EDUSKUNTA_API, USER_AGENT, fetchAllRows, fetchTable, firstNimi, mapPool, rowsOf, xmlBlock, xmlText } from "./eduskunta";

const SITE = "https://www.eduskunta.fi";

function norm(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function intish(value: string): number {
  const parsed = Number.parseInt(value.trim(), 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

function absUrl(path: string): string {
  if (!path) return SITE;
  if (path.startsWith("http")) return path;
  return `${SITE}${path.startsWith("/") ? path : `/${path}`}`;
}

function datePart(value: string): string {
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value.trim());
  return match?.[1] ?? "";
}

type Seat = {
  henkiloNro: number;
  firstName: string;
  lastName: string;
  partyCode: string;
  seatNumber: number;
  isMinister: boolean;
};

async function loadSeats(): Promise<Seat[]> {
  const rows = await fetchAllRows("SeatingOfParliament");
  return rows.map((row) => ({
    henkiloNro: intish(row.hetekaId),
    firstName: row.firstname.trim(),
    lastName: row.lastname.trim(),
    partyCode: row.party.trim(),
    seatNumber: intish(row.seatNumber),
    isMinister: ["t", "true", "1", "k"].includes(row.minister.trim().toLowerCase()),
  }));
}

async function loadMember(henkiloNro: number): Promise<{ callingName: string; partyName: string; constituency: string | null } | null> {
  const table = await fetchTable(
    `MemberOfParliament/rows?columnName=personId&columnValue=${henkiloNro}&page=0&perPage=1`,
  );
  const row = rowsOf(table)[0];
  if (!row) return null;
  const xml = row.XmlDataFi || row.XmlData || "";
  if (!xml) return null;
  const partyName = firstNimi(xmlBlock(xml, "NykyinenEduskuntaryhma"));
  const constituency = firstNimi(xmlBlock(xml, "NykyinenVaalipiiri"));
  const callingName = xmlText(xml, "KutsumaNimi");
  return {
    callingName,
    partyName,
    constituency: constituency || null,
  };
}

type FetchedVote = {
  record: VoteRecord;
  apiJaa: number;
  apiEi: number;
  apiTyhja: number;
  apiPoissa: number;
  fetched: number;
  source: "open-data" | "eduskuntadata";
};

type SittingContext = {
  sitting: Set<number>;
  mpById: Map<number, MpRecord>;
  partyCodeByName: Map<string, string>;
  ptkCache: Map<string, string>;
};

async function findOpenDataVoteId(sessionYear: number, sessionNumber: number, voteNumber: number): Promise<number | null> {
  for (let page = 0; page < 10; page += 1) {
    const table = await fetchTable(
      `SaliDBAanestys/rows?columnName=IstuntoNumero&columnValue=${sessionNumber}&page=${page}&perPage=100`,
    );
    const match = rowsOf(table).find(
      (row) =>
        row.KieliId.trim() === "1" &&
        intish(row.IstuntoVPVuosi) === sessionYear &&
        intish(row.IstuntoNumero) === sessionNumber &&
        intish(row.AanestysNumero) === voteNumber &&
        ["0", "false"].includes(row.AanestysMitatoity.trim().toLowerCase()),
    );
    if (match) return intish(match.AanestysId);
    if (!table.hasMore || table.rowData.length === 0) break;
  }
  return null;
}

async function fetchPtkXml(sessionYear: number, sessionNumber: number, cache: Map<string, string>): Promise<{ xml: string; url: string }> {
  const tunnus = `PTK ${sessionNumber}/${sessionYear} vp`;
  const url = `${EDUSKUNTA_API}/VaskiData/rows?columnName=Eduskuntatunnus&columnValue=${encodeURIComponent(tunnus)}&page=0&perPage=20`;
  const cached = cache.get(tunnus);
  if (cached) return { xml: cached, url };
  const table = await fetchTable(url);
  const recs = rowsOf(table)
    .filter((row) => (row.XmlData ?? "").includes("Record_fi"))
    .sort((a, b) => String(b.Created ?? "").localeCompare(String(a.Created ?? "")));
  const best = recs[0]?.XmlData;
  if (!best) throw new Error(`No Finnish PTK XML in VaskiData for ${tunnus}`);
  cache.set(tunnus, best);
  return { xml: best, url };
}

async function fetchHtml(url: string, attempt = 0): Promise<string> {
  const response = await fetch(url, { headers: { "User-Agent": USER_AGENT, Accept: "text/html" } });
  if ((response.status === 429 || response.status >= 500) && attempt < 4) {
    await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** attempt));
    return fetchHtml(url, attempt + 1);
  }
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return response.text();
}

async function loadOpenDataVoteOnce(
  card: CuratedVote,
  openDataId: number,
  sitting: Set<number>,
  verifyTitle: boolean,
): Promise<FetchedVote> {
  const table = await fetchTable(`SaliDBAanestys/rows?columnName=AanestysId&columnValue=${openDataId}&page=0&perPage=10`);
  const finnish = rowsOf(table).find((row) => row.KieliId.trim() === "1");
  if (!finnish) throw new Error(`No Finnish SaliDBAanestys row for ${openDataId}`);
  if (!["0", "false"].includes(finnish.AanestysMitatoity.trim().toLowerCase())) {
    throw new Error(`Vote ${openDataId} is marked voided`);
  }
  const title = norm(finnish.AanestysOtsikko);
  if (verifyTitle && title !== norm(card.expectTitle)) {
    throw new Error(`Title mismatch for ${openDataId}: API «${title}» / card «${card.expectTitle}»`);
  }

  const apiJaa = intish(finnish.AanestysTulosJaa);
  const apiEi = intish(finnish.AanestysTulosEi);
  const apiTyhja = intish(finnish.AanestysTulosTyhjia);
  const apiPoissa = intish(finnish.AanestysTulosPoissa);
  const expectedTotal = intish(finnish.AanestysTulosYhteensa) || apiJaa + apiEi + apiTyhja + apiPoissa;

  // Offset pages on this API are not stable: the same EdustajaId can appear
  // on two pages and another MP can be missing. Union by EdustajaId until the
  // deduped marks match the official totals on SaliDBAanestys.
  const byEdustajaId = new Map<string, { choice: BallotChoice; raw: string; henkiloNro: number; partyCode: string }>();
  let fetched = 0;
  for (let round = 0; round < 8 && byEdustajaId.size < expectedTotal; round += 1) {
    for (let page = 0; page < 6; page += 1) {
      const data = await fetchTable(
        `SaliDBAanestysEdustaja/rows?columnName=AanestysId&columnValue=${openDataId}&page=${page}&perPage=100`,
      );
      for (const row of rowsOf(data)) {
        if (intish(row.AanestysId) !== openDataId) continue;
        fetched += 1;
        const id = row.EdustajaId.trim();
        const choice = normaliseChoice(row.EdustajaAanestys);
        const previous = byEdustajaId.get(id);
        if (previous && previous.choice !== choice) {
          throw new Error(`Conflicting marks for ballot ${id} on vote ${openDataId}`);
        }
        byEdustajaId.set(id, {
          choice,
          raw: row.EdustajaAanestys.trim(),
          henkiloNro: intish(row.EdustajaHenkiloNumero),
          partyCode: row.EdustajaRyhmaLyhenne.trim(),
        });
      }
      if (!data.hasMore || data.rowData.length === 0) break;
    }
  }

  const counts: Record<BallotChoice, number> = { jaa: 0, ei: 0, tyhja: 0, poissa: 0, muu: 0 };
  const ballots: Record<string, StoredBallot> = {};
  const seenHenkilo = new Map<number, BallotChoice>();
  for (const row of byEdustajaId.values()) {
    counts[row.choice] += 1;
    const prior = seenHenkilo.get(row.henkiloNro);
    if (prior && prior !== row.choice) {
      throw new Error(`MP ${row.henkiloNro} has two marks on vote ${openDataId}`);
    }
    seenHenkilo.set(row.henkiloNro, row.choice);
    if (!sitting.has(row.henkiloNro)) continue;
    ballots[String(row.henkiloNro)] = { choice: row.choice, partyCode: row.partyCode };
  }

  if (
    byEdustajaId.size !== expectedTotal ||
    counts.jaa !== apiJaa ||
    counts.ei !== apiEi ||
    counts.tyhja !== apiTyhja ||
    counts.poissa !== apiPoissa
  ) {
    throw new Error(
      `Ballot totals for ${openDataId} do not match SaliDBAanestys ` +
        `(rows ${byEdustajaId.size}/${expectedTotal}, jaa ${counts.jaa}/${apiJaa}, ei ${counts.ei}/${apiEi}, ` +
        `tyhjä ${counts.tyhja}/${apiTyhja}, poissa ${counts.poissa}/${apiPoissa})`,
    );
  }

  const votedOn = datePart(finnish.AanestysAlkuaika) || datePart(finnish.IstuntoPvm);
  const record: VoteRecord = {
    aanestysId: card.aanestysId,
    slug: card.slug,
    sortOrder: card.sortOrder,
    theme: card.theme,
    questionFi: card.questionFi,
    backgroundFi: card.backgroundFi,
    jaaMeansFi: card.jaaMeansFi,
    eiMeansFi: card.eiMeansFi,
    keywordsFi: [...card.keywordsFi],
    reviewed: true,
    reviewedOn: card.reviewedOn,
    titleFi: verifyTitle ? title : card.expectTitle,
    titleSv: card.expectTitleSv,
    itemTitle: norm(finnish.KohtaOtsikko),
    matterId: norm(finnish.AanestysValtiopaivaasia),
    stage: norm(finnish.KohtaKasittelyOtsikko),
    sessionYear: intish(finnish.IstuntoVPVuosi),
    sessionNumber: intish(finnish.IstuntoNumero),
    voteNumber: intish(finnish.AanestysNumero),
    votedOn,
    votedAtRaw: finnish.AanestysAlkuaika.trim(),
    sessionPvmRaw: finnish.IstuntoPvm.trim(),
    jaaCount: apiJaa,
    eiCount: apiEi,
    abstainCount: apiTyhja,
    absentCount: apiPoissa,
    votePageUrl: card.verifiedPageUrl,
    minutesUrl: absUrl(finnish.AanestysPoytakirjaUrl.trim()),
    matterUrl: absUrl(finnish.AanestysValtiopaivaasiaUrl.trim()),
    apiUrl: `${EDUSKUNTA_API}/SaliDBAanestys/rows?columnName=AanestysId&columnValue=${openDataId}&perPage=10`,
    ballotsApiUrl: `${EDUSKUNTA_API}/SaliDBAanestysEdustaja/rows?columnName=AanestysId&columnValue=${openDataId}&perPage=100`,
    ballots,
  };
  return { record, apiJaa, apiEi, apiTyhja, apiPoissa, fetched, source: "open-data" };
}

async function loadSecondaryVoteOnce(card: CuratedVote, ctx: SittingContext): Promise<FetchedVote> {
  const sec = card.secondarySource!;
  // Switch to open data automatically if SaliDBAanestys now has this session/vote.
  const openDataId = await findOpenDataVoteId(sec.sessionYear, sec.sessionNumber, sec.voteNumber);
  if (openDataId !== null) {
    console.log(`Vote ${card.aanestysId} (${sec.sessionYear}/${sec.sessionNumber}/${sec.voteNumber}) found in open data as ${openDataId}; using SaliDBAanestys`);
    return loadOpenDataVoteOnce(card, openDataId, ctx.sitting, false);
  }

  const { xml, url: ptkApiUrl } = await fetchPtkXml(sec.sessionYear, sec.sessionNumber, ctx.ptkCache);
  const ptk = parsePtkVote(xml, sec.sessionYear, sec.sessionNumber, sec.voteNumber);
  if (!ptk) {
    throw new Error(`Vote ${sec.sessionNumber}/${sec.voteNumber} not found in PTK ${sec.sessionNumber}/${sec.sessionYear} vp`);
  }
  if (norm(ptk.caption) !== norm(card.expectTitle)) {
    throw new Error(`PTK caption mismatch for ${card.aanestysId}: PTK «${ptk.caption}» / card «${card.expectTitle}»`);
  }

  const edkUrl = eduskuntadataUrl(sec.sessionYear, sec.sessionNumber, sec.voteNumber);
  const html = await fetchHtml(edkUrl);
  const rows = parseEduskuntadataHtml(html);
  validateSecondaryBallots(rows, ptk);

  const ballots: Record<string, StoredBallot> = {};
  for (const row of rows) {
    if (!ctx.sitting.has(row.henkiloNro)) continue;
    const mp = ctx.mpById.get(row.henkiloNro);
    const partyCode = ctx.partyCodeByName.get(row.partyName) ?? mp?.partyCode ?? "";
    if (!partyCode) {
      throw new Error(`Could not resolve party code for MP ${row.henkiloNro} (${row.partyName}) on vote ${card.aanestysId}`);
    }
    ballots[String(row.henkiloNro)] = { choice: row.choice, partyCode };
  }

  const matterUrl = `${SITE}/FI/vaski/KasittelytiedotValtiopaivaasia/Sivut/${encodeURIComponent(ptk.matterId.replace(/\s+vp$/i, "").replace(/\s+/g, "_"))}.aspx`;
  const minutesUrl = `${SITE}/FI/vaski/Poytakirja/Sivut/PTK_${sec.sessionNumber}+${sec.sessionYear}.aspx`;

  const record: VoteRecord = {
    aanestysId: card.aanestysId,
    slug: card.slug,
    sortOrder: card.sortOrder,
    theme: card.theme,
    questionFi: card.questionFi,
    backgroundFi: card.backgroundFi,
    jaaMeansFi: card.jaaMeansFi,
    eiMeansFi: card.eiMeansFi,
    keywordsFi: [...card.keywordsFi],
    reviewed: true,
    reviewedOn: card.reviewedOn,
    titleFi: ptk.caption,
    titleSv: card.expectTitleSv,
    itemTitle: ptk.itemTitle,
    matterId: ptk.matterId,
    stage: ptk.stage,
    sessionYear: sec.sessionYear,
    sessionNumber: sec.sessionNumber,
    voteNumber: sec.voteNumber,
    votedOn: ptk.votedOn,
    votedAtRaw: ptk.votedOn,
    sessionPvmRaw: ptk.votedOn,
    jaaCount: ptk.jaa,
    eiCount: ptk.ei,
    abstainCount: ptk.tyhja,
    absentCount: ptk.poissa,
    votePageUrl: card.verifiedPageUrl,
    minutesUrl,
    matterUrl,
    apiUrl: ptkApiUrl,
    ballotsApiUrl: edkUrl,
    ballots,
  };
  return {
    record,
    apiJaa: ptk.jaa,
    apiEi: ptk.ei,
    apiTyhja: ptk.tyhja,
    apiPoissa: ptk.poissa,
    fetched: rows.length,
    source: "eduskuntadata",
  };
}

async function loadVote(card: CuratedVote, ctx: SittingContext, attempt = 0): Promise<FetchedVote> {
  try {
    return card.secondarySource
      ? await loadSecondaryVoteOnce(card, ctx)
      : await loadOpenDataVoteOnce(card, card.aanestysId, ctx.sitting, true);
  } catch (error) {
    if (attempt >= 2) throw error;
    console.warn(`Retrying vote ${card.aanestysId} after: ${error instanceof Error ? error.message : error}`);
    await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
    return loadVote(card, ctx, attempt + 1);
  }
}

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  const started = new Date();
  console.log(`Ingest started ${started.toISOString()}`);

  const seats = await loadSeats();
  if (seats.length < 190 || seats.length > 210) {
    throw new Error(`Unexpected seating count ${seats.length}`);
  }
  const sitting = new Set(seats.map((seat) => seat.henkiloNro));
  console.log(`Seats: ${seats.length}`);

  const profiles = await mapPool(seats, 8, async (seat) => {
    const profile = await loadMember(seat.henkiloNro);
    return { seat, profile };
  });

  const mps: MpRecord[] = profiles
    .map(({ seat, profile }) => ({
      henkiloNro: seat.henkiloNro,
      firstName: seat.firstName,
      lastName: seat.lastName,
      callingName: profile?.callingName || seat.firstName,
      partyCode: seat.partyCode,
      partyName: profile?.partyName || seat.partyCode,
      constituency: profile?.constituency ?? null,
      seatNumber: seat.seatNumber,
      isMinister: seat.isMinister,
      sourceUrl: `${EDUSKUNTA_API}/MemberOfParliament/rows?columnName=personId&columnValue=${seat.henkiloNro}&perPage=1`,
    }))
    .sort((a, b) => a.lastName.localeCompare(b.lastName, "fi") || a.firstName.localeCompare(b.firstName, "fi"));

  const unnamed = mps.filter((mp) => mp.partyName === mp.partyCode);
  if (unnamed.length) {
    console.warn(`Party name fell back to the seating code for ${unnamed.map((mp) => `${mp.callingName} ${mp.lastName} (${mp.partyCode})`).join(", ")}`);
  }

  const ctx: SittingContext = {
    sitting,
    mpById: new Map(mps.map((mp) => [mp.henkiloNro, mp])),
    partyCodeByName: new Map(mps.map((mp) => [mp.partyName, mp.partyCode])),
    ptkCache: new Map(),
  };

  const fetched: FetchedVote[] = [];
  for (const card of curatedVotes) {
    const item = await loadVote(card, ctx);
    fetched.push(item);
    console.log(`Vote ${card.aanestysId} ok [${item.source}] (${fetched.length}/${curatedVotes.length})`);
  }
  const votes = fetched.map((item) => item.record).sort((a, b) => a.sortOrder - b.sortOrder);
  const ballotCount = votes.reduce((sum, vote) => sum + Object.keys(vote.ballots).length, 0);
  const fetchedRows = fetched.reduce((sum, item) => sum + item.fetched, 0);

  const dataset: Dataset = {
    generatedAt: new Date().toISOString(),
    attribution: ATTRIBUTION,
    licenseName: "CC Nimeä 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/deed.fi",
    licenseSourceUrl: "https://www.eduskunta.fi/fi/avoin-data/mita-on-avoin-data",
    sourcePortal: "https://avoindata.eduskunta.fi",
    mpCount: mps.length,
    voteCount: votes.length,
    ballotCount,
    mps,
    votes,
  };

  if (databaseUrl) {
    const prisma = new PrismaClient();
    const ids = votes.map((vote) => vote.aanestysId);
    const mpIds = mps.map((mp) => mp.henkiloNro);
    try {
      for (const mp of mps) {
        await prisma.mp.upsert({
          where: { henkiloNro: mp.henkiloNro },
          create: mp,
          update: mp,
        });
      }
      for (const vote of votes) {
        const { ballots, keywordsFi, questionFi, backgroundFi, jaaMeansFi, eiMeansFi, theme, reviewed, reviewedOn, ai: _ai, ...rest } = vote;
        void _ai;
        await prisma.vote.upsert({
          where: { aanestysId: vote.aanestysId },
          create: rest,
          update: rest,
        });
        await prisma.voteCard.upsert({
          where: { aanestysId: vote.aanestysId },
          create: {
            aanestysId: vote.aanestysId,
            theme,
            questionFi,
            backgroundFi,
            jaaMeansFi,
            eiMeansFi,
            keywordsFi: [...keywordsFi],
            reviewed,
            reviewedOn,
          },
          update: {
            theme,
            questionFi,
            backgroundFi,
            jaaMeansFi,
            eiMeansFi,
            keywordsFi: [...keywordsFi],
            reviewed,
            reviewedOn,
          },
        });
        void ballots;
      }

      await prisma.ballot.deleteMany({ where: { aanestysId: { in: ids } } });
      const ballotRows = votes.flatMap((vote) =>
        Object.entries(vote.ballots).map(([henkiloNro, ballot]) => ({
          aanestysId: vote.aanestysId,
          henkiloNro: Number(henkiloNro),
          choice: ballot.choice,
          partyCode: ballot.partyCode,
          rawChoice: ballot.choice,
        })),
      );
      for (let offset = 0; offset < ballotRows.length; offset += 1000) {
        await prisma.ballot.createMany({ data: ballotRows.slice(offset, offset + 1000) });
      }

      await prisma.ballot.deleteMany({ where: { henkiloNro: { notIn: mpIds } } });
      await prisma.voteCard.deleteMany({ where: { aanestysId: { notIn: ids } } });
      await prisma.ballot.deleteMany({ where: { aanestysId: { notIn: ids } } });
      await prisma.vote.deleteMany({ where: { aanestysId: { notIn: ids } } });
      await prisma.mp.deleteMany({ where: { henkiloNro: { notIn: mpIds } } });

      await prisma.ingestRun.create({
        data: {
          startedAt: started,
          finishedAt: new Date(),
          mpCount: mps.length,
          voteCount: votes.length,
          ballotCount,
          note: `Fetched ${fetchedRows} ballot rows (open-data + verified eduskuntadata.fi); stored ${ballotCount} for sitting MPs.`,
        },
      });
    } finally {
      await prisma.$disconnect();
    }
  } else {
    console.log("DATABASE_URL is not set; skipping PostgreSQL sync and writing data/snapshot.json only.");
  }

  writeFileSync(new URL("../data/snapshot.json", import.meta.url), `${JSON.stringify(dataset, null, 2)}\n`);
  console.log(
    JSON.stringify(
      {
        mpCount: mps.length,
        voteCount: votes.length,
        ballotCount,
        fetchedBallotRows: fetchedRows,
        ministers: mps.filter((mp) => mp.isMinister).length,
        generatedAt: dataset.generatedAt,
      },
      null,
      2,
    ),
  );
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
