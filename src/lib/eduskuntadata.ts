import { normaliseChoice } from "./choices";
import type { BallotChoice } from "./types";

export type EduskuntadataBallot = {
  henkiloNro: number;
  name: string;
  partyName: string;
  constituency: string;
  rawChoice: string;
  choice: BallotChoice;
};

export type PtkVoteSummary = {
  sessionYear: number;
  sessionNumber: number;
  voteNumber: number;
  votedOn: string;
  matterId: string;
  itemTitle: string;
  stage: string;
  caption: string;
  jaa: number;
  ei: number;
  tyhja: number;
  poissa: number;
};

function decodeEntities(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ");
}

function norm(value: string): string {
  return decodeEntities(value).replace(/\s+/g, " ").trim();
}

export function eduskuntadataUrl(sessionYear: number, sessionNumber: number, voteNumber: number): string {
  return `https://eduskuntadata.fi/aanestykset/${sessionYear}-${sessionNumber}-${voteNumber}`;
}

/**
 * Parses the "Edustajakohtaiset äänet" table from an eduskuntadata.fi vote page.
 * Each MP row links to /edustajat/<henkiloNro>, matching SeatingOfParliament.hetekaId.
 */
export function parseEduskuntadataHtml(html: string): EduskuntadataBallot[] {
  const rowRe =
    /<tr>\s*<td>\s*<a[^>]*href="\/edustajat\/(\d+)"[^>]*>([^<]+)<\/a>\s*<\/td>\s*<td[^>]*data-label="Puolue"[^>]*>([^<]*)<\/td>\s*<td[^>]*data-label="Vaalipiiri"[^>]*>([^<]*)<\/td>\s*<td[^>]*data-label="Ääni"[^>]*>\s*<span[^>]*>([^<]+)<\/span>\s*<\/td>\s*<\/tr>/g;
  const rows: EduskuntadataBallot[] = [];
  let match: RegExpExecArray | null;
  while ((match = rowRe.exec(html)) !== null) {
    const rawChoice = norm(match[5]);
    rows.push({
      henkiloNro: Number.parseInt(match[1], 10),
      name: norm(match[2]),
      partyName: norm(match[3]),
      constituency: norm(match[4]),
      rawChoice,
      choice: normaliseChoice(rawChoice),
    });
  }
  return rows;
}

function finnishDateToIso(value: string): string {
  const match = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(value.trim());
  if (!match) return "";
  const day = match[1].padStart(2, "0");
  const month = match[2].padStart(2, "0");
  return `${match[3]}-${month}-${day}`;
}

/**
 * Extracts a single vote record from a Finnish plenary minutes XML (VaskiData Record_fi).
 */
export function parsePtkVote(
  xml: string,
  sessionYear: number,
  sessionNumber: number,
  voteNumber: number,
): PtkVoteSummary | null {
  const dateMatch = /<met1:LaadintaPvmTeksti>([^<]*)</.exec(xml);
  const votedOn = finnishDateToIso(dateMatch?.[1] ?? "");

  const blocks: { index: number; tag: string }[] = [];
  const blockRe = /<vsk:(Asiakohta|MuuAsiakohta)\b[^>]*>/g;
  let bm: RegExpExecArray | null;
  while ((bm = blockRe.exec(xml)) !== null) {
    blocks.push({ index: bm.index, tag: bm[0] });
  }

  const voteRe = /<vsk:AanestysKappaleKooste>([\s\S]*?)<\/vsk:AanestysKappaleKooste>/g;
  let vm: RegExpExecArray | null;
  while ((vm = voteRe.exec(xml)) !== null) {
    const body = vm[1];
    const ref = /aanestysNroTeksti="(\d+)"[^>]*kokousNroTeksti="(\d+)"/.exec(body);
    if (!ref) continue;
    if (Number.parseInt(ref[1], 10) !== voteNumber || Number.parseInt(ref[2], 10) !== sessionNumber) continue;

    const resultMatch = /AanestysTulosTeksti>([^<]*)</.exec(body);
    const resultText = norm(resultMatch?.[1] ?? "");
    const counts = { jaa: 0, ei: 0, tyhja: 0, poissa: 0 };
    for (const cm of resultText.matchAll(/(jaa|ei|tyhjiä|poissa)\s+(\d+)/gi)) {
      const key = cm[1].toLocaleLowerCase("fi");
      const val = Number.parseInt(cm[2], 10);
      if (key === "jaa") counts.jaa = val;
      else if (key === "ei") counts.ei = val;
      else if (key.startsWith("tyhj")) counts.tyhja = val;
      else if (key === "poissa") counts.poissa = val;
    }

    const beforeResult = body.split("<vsk:AanestysTulos")[0] ?? "";
    const caption = norm(beforeResult.replace(/<[^>]+>/g, " "));

    const prevAsi = blocks.filter((b) => b.index < vm!.index && b.tag.startsWith("<vsk:Asiakohta"));
    let matterId = "";
    let itemTitle = "";
    let stage = "";
    if (prevAsi.length > 0) {
      const lastAsi = prevAsi[prevAsi.length - 1];
      const matterAttr = /met1:eduskuntaTunnus="([^"]*)"/.exec(lastAsi.tag);
      matterId = norm(matterAttr?.[1] ?? "");
      const segment = xml.slice(lastAsi.index, vm.index);
      const titleMatch = /<vsk:KohtaNimeke>[\s\S]*?NimekeTeksti>([^<]*)</.exec(segment);
      itemTitle = norm(titleMatch?.[1] ?? "");
      if (!matterId) {
        const fallbackMatter = /<met1:EduskuntaTunnus>([^<]*)</.exec(segment);
        matterId = norm(fallbackMatter?.[1] ?? "");
      }
      const stages = [...segment.matchAll(/<sis1:ValiotsikkoTeksti>([^<]*)<\/sis1:ValiotsikkoTeksti>/g)];
      stage = stages.length > 0 ? norm(stages[stages.length - 1][1]) : "";
    }

    return {
      sessionYear,
      sessionNumber,
      voteNumber,
      votedOn,
      matterId,
      itemTitle,
      stage,
      caption,
      ...counts,
    };
  }
  return null;
}

export function validateSecondaryBallots(
  ballots: readonly EduskuntadataBallot[],
  ptk: Pick<PtkVoteSummary, "sessionYear" | "sessionNumber" | "voteNumber" | "jaa" | "ei" | "tyhja" | "poissa">,
): { counts: Record<BallotChoice, number>; total: number } {
  const counts: Record<BallotChoice, number> = { jaa: 0, ei: 0, tyhja: 0, poissa: 0, muu: 0 };
  const seen = new Map<number, BallotChoice>();
  for (const row of ballots) {
    if (!Number.isFinite(row.henkiloNro) || row.henkiloNro <= 0) {
      throw new Error(`Invalid MP id in eduskuntadata ballot for ${ptk.sessionYear}-${ptk.sessionNumber}-${ptk.voteNumber}`);
    }
    const prev = seen.get(row.henkiloNro);
    if (prev) {
      throw new Error(`Duplicate MP ${row.henkiloNro} in eduskuntadata ballot for ${ptk.sessionYear}-${ptk.sessionNumber}-${ptk.voteNumber}`);
    }
    seen.set(row.henkiloNro, row.choice);
    counts[row.choice] += 1;
  }
  const expectedTotal = ptk.jaa + ptk.ei + ptk.tyhja + ptk.poissa;
  if (
    ballots.length !== expectedTotal ||
    counts.jaa !== ptk.jaa ||
    counts.ei !== ptk.ei ||
    counts.tyhja !== ptk.tyhja ||
    counts.poissa !== ptk.poissa ||
    counts.muu !== 0
  ) {
    throw new Error(
      `Secondary ballot totals for ${ptk.sessionYear}-${ptk.sessionNumber}-${ptk.voteNumber} do not match PTK ` +
        `(rows ${ballots.length}/${expectedTotal}, jaa ${counts.jaa}/${ptk.jaa}, ei ${counts.ei}/${ptk.ei}, ` +
        `tyhjä ${counts.tyhja}/${ptk.tyhja}, poissa ${counts.poissa}/${ptk.poissa})`,
    );
  }
  return { counts, total: ballots.length };
}
