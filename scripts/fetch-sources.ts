import { readFileSync, writeFileSync } from "node:fs";
import { curatedVotes, type CuratedVote } from "../content/curated-votes";
import {
  extractRasanenProposal,
  extractSisaltoKuvaus,
  textHash,
  type BillSource,
  type BillSourceFile,
  type BillSourceKind,
} from "../src/lib/bill-sources";
import { EDUSKUNTA_API, fetchTable, mapPool, rowsOf } from "./eduskunta";

const OUT_PATH = new URL("../content/bill-sources.json", import.meta.url);

/** Votes whose case has no «Esityksen pääasiallinen sisältö» block in Vaski. */
const OVERRIDES: Record<number, { kind: BillSourceKind; documentTunnus: string }> = {
  // Citizens' initiative: the initiative text is only a PDF attachment, so use the committee report summary.
  55318: { kind: "kaa-valiokunta", documentTunnus: "LaVM 4/2025 vp" },
  // Budget confidence vote: the vote is on the no-confidence proposal printed in the plenary record.
  56199: { kind: "luottamuslause-ptk", documentTunnus: "PTK 133/2025 vp" },
};

export function caseIdOf(card: Pick<CuratedVote, "backgroundFi">): string | null {
  return card.backgroundFi.match(/Asia ([A-ZÅÄÖ]+ \d+\/\d{4} vp)/)?.[1] ?? null;
}

function vaskiUrl(tunnus: string): string {
  return `${EDUSKUNTA_API}/VaskiData/rows?columnName=Eduskuntatunnus&columnValue=${encodeURIComponent(tunnus)}&perPage=100`;
}

async function fetchDocuments(tunnus: string): Promise<{ id: string; xml: string; created: string }[]> {
  const out: { id: string; xml: string; created: string }[] = [];
  for (let page = 0; page < 5; page += 1) {
    const table = await fetchTable(`${vaskiUrl(tunnus)}&page=${page}`);
    for (const row of rowsOf(table)) out.push({ id: row.Id ?? "", xml: row.XmlData ?? "", created: row.Created ?? "" });
    if (!table.hasMore) break;
  }
  return out;
}

async function sourceFor(card: CuratedVote): Promise<BillSource> {
  const tunnus = caseIdOf(card);
  if (!tunnus) throw new Error(`No case id in card ${card.aanestysId}`);
  const override = OVERRIDES[card.aanestysId];
  const kind: BillSourceKind = override?.kind ?? "he-sisalto";
  const documentTunnus = override?.documentTunnus ?? tunnus;
  const docs = await fetchDocuments(documentTunnus);
  const candidates = docs
    .map((doc) => ({
      doc,
      text: kind === "luottamuslause-ptk" ? extractRasanenProposal(doc.xml) : extractSisaltoKuvaus(doc.xml),
    }))
    .filter((entry): entry is { doc: (typeof docs)[number]; text: string } => Boolean(entry.text))
    // Latest import first, then the longest text, so the choice is stable.
    .sort((a, b) => b.doc.created.localeCompare(a.doc.created) || b.text.length - a.text.length);
  const best = candidates[0];
  if (!best) throw new Error(`No source text found for ${card.aanestysId} (${documentTunnus})`);
  return {
    aanestysId: card.aanestysId,
    tunnus,
    documentTunnus,
    kind,
    vaskiId: best.doc.id,
    vaskiCreated: best.doc.created,
    sourceUrl: vaskiUrl(documentTunnus),
    pageUrl: card.verifiedPageUrl,
    text: best.text,
    textHash: textHash(best.text),
  };
}

async function main(): Promise<void> {
  const onlyMissing = process.argv.includes("--only-missing");
  let previous: BillSourceFile = { items: [] };
  try {
    previous = JSON.parse(readFileSync(OUT_PATH, "utf8")) as BillSourceFile;
  } catch {
    previous = { items: [] };
  }
  const existingById = new Map(previous.items.map((item) => [item.aanestysId, item]));
  const failures: string[] = [];
  const results = await mapPool(curatedVotes, 3, async (card) => {
    if (onlyMissing && existingById.has(card.aanestysId)) {
      return existingById.get(card.aanestysId) ?? null;
    }
    try {
      return await sourceFor(card);
    } catch (error) {
      failures.push(`${card.aanestysId}: ${error instanceof Error ? error.message : "failed"}`);
      return null;
    }
  });
  // A failed fetch keeps the cached text rather than dropping the vote.
  const items = curatedVotes.flatMap((card, index) => {
    const fresh = results[index];
    if (fresh) return [fresh];
    const cached = previous.items.find((item) => item.aanestysId === card.aanestysId);
    return cached ? [cached] : [];
  });
  writeFileSync(OUT_PATH, `${JSON.stringify({ items }, null, 2)}\n`);
  const lengths = items.map((item) => item.text.length);
  console.log(`Wrote ${items.length}/${curatedVotes.length} sources. Text length min ${Math.min(...lengths)}, max ${Math.max(...lengths)}.`);
  if (failures.length > 0) {
    console.error(`Failed (${failures.length}):\n${failures.join("\n")}`);
    process.exitCode = 1;
  }
}

const entry = process.argv[1] ?? "";
if (entry.endsWith("fetch-sources.ts") || entry.endsWith("fetch-sources.js")) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "fetch-sources failed");
    process.exitCode = 1;
  });
}
