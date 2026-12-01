import type { CuratedVote } from "../../content/curated-votes";

/** One offline Grok draft. Empty claim/summary means the model has not run. */
export type AiClaimRecord = {
  aanestysId: number;
  claim: string;
  summary: string;
  aiGenerated: boolean;
  reviewed: boolean;
  model: string | null;
  generatedOn: string | null;
  sourceHash: string;
  polarity: "unchecked" | "aligned" | "mismatch";
  polarityNote: string;
};

export type AiClaimFile = {
  model: string | null;
  generatedAt: string | null;
  items: AiClaimRecord[];
};

export type SourcePacket = {
  aanestysId: number;
  expectTitle: string;
  expectTitleSv: string;
  questionFi: string;
  backgroundFi: string;
  jaaMeansFi: string;
  eiMeansFi: string;
  keywordsFi: string[];
  verifiedPageUrl: string;
};

export type GeneratedClaim = {
  claim: string;
  summary: string;
  jaaSide: string;
};

export const GENERATION_SYSTEM = [
  "Kirjoitat suomeksi yhden äänestysväitteen eduskunnan virallisesta lähdepaketista.",
  "Käytä vain paketissa olevia tietoja. Älä keksi vaikutuksia, lukuja, perusteluja tai taustaa, jota paketissa ei ole.",
  "Älä käytä verkkohakua, uutisia tai omaa muistitietoa lakiesityksen sisällöstä.",
  "Väitteen napaisuus on sitova: käyttäjän Jaa tarkoittaa täsmälleen samaa kuin eduskuntaäänestyksen Jaa.",
  "Virallisessa otsikossa vinoviivan vasen puoli on Jaa ja oikea puoli on Ei.",
  "Palauta vain JSON-objekti avaimilla claim, summary ja jaaSide.",
  "claim on yksi neutraali virke, johon vastataan Jaa tai Ei. Jaa hyväksyy claim-virkkeen.",
  "summary on 2–3 virkettä selkokieltä siitä, mitä äänestys paketissa kerrotun mukaan koskee.",
  "jaaSide toistaa lähdepaketin Jaa-vaihtoehdon sanat, ei Ei-vaihtoehtoa eikä koko otsikkoa.",
].join(" ");

export const POLARITY_SYSTEM = [
  "Tarkistat, onko suomenkielinen väite samansuuntainen eduskuntaäänestyksen Jaa-vaihtoehdon kanssa.",
  "Käytä vain annettua väitettä ja virallisia Jaa/Ei-kuvauksia. Älä täydennä puuttuvia tietoja.",
  "aligned on true vain, jos Jaa-vastaus väitteeseen on sama valinta kuin virallinen Jaa, ei virallinen Ei.",
  "Jos väite on monitulkintainen, käänteinen tai sisältää molemmat puolet, aligned on false.",
  "Palauta vain JSON-objekti avaimilla aligned (boolean) ja reason (lyhyt suomenkielinen perustelu).",
].join(" ");

export function sourcePacket(card: Pick<
  CuratedVote,
  | "aanestysId"
  | "expectTitle"
  | "expectTitleSv"
  | "questionFi"
  | "backgroundFi"
  | "jaaMeansFi"
  | "eiMeansFi"
  | "keywordsFi"
  | "verifiedPageUrl"
>): SourcePacket {
  return {
    aanestysId: card.aanestysId,
    expectTitle: card.expectTitle,
    expectTitleSv: card.expectTitleSv,
    questionFi: card.questionFi,
    backgroundFi: card.backgroundFi,
    jaaMeansFi: card.jaaMeansFi,
    eiMeansFi: card.eiMeansFi,
    keywordsFi: [...card.keywordsFi],
    verifiedPageUrl: card.verifiedPageUrl,
  };
}

export function emptyClaim(aanestysId: number, hash: string): AiClaimRecord {
  return {
    aanestysId,
    claim: "",
    summary: "",
    aiGenerated: true,
    reviewed: false,
    model: null,
    generatedOn: null,
    sourceHash: hash,
    polarity: "unchecked",
    polarityNote: "",
  };
}

/** Keep human-published text, but never treat a changed source as still reviewed. */
export function refreshClaim(existing: AiClaimRecord | undefined, aanestysId: number, hash: string): AiClaimRecord {
  if (!existing) return emptyClaim(aanestysId, hash);
  const next: AiClaimRecord = { ...existing, aanestysId, sourceHash: hash };
  if (existing.sourceHash !== hash && (existing.claim.trim() || existing.summary.trim())) {
    next.reviewed = false;
    next.polarity = "unchecked";
    next.polarityNote = "Lähdepaketti muuttui. Tiivistelmää ei julkaista ennen uutta tarkistusta.";
  }
  return next;
}

export function generationMessages(packet: SourcePacket): { role: "system" | "user"; content: string }[] {
  return [
    { role: "system", content: GENERATION_SYSTEM },
    { role: "user", content: JSON.stringify(packet) },
  ];
}

export function polarityMessages(packet: SourcePacket, generated: GeneratedClaim): { role: "system" | "user"; content: string }[] {
  return [
    { role: "system", content: POLARITY_SYSTEM },
    {
      role: "user",
      content: JSON.stringify({
        claim: generated.claim,
        summary: generated.summary,
        expectTitle: packet.expectTitle,
        jaaMeansFi: packet.jaaMeansFi,
        eiMeansFi: packet.eiMeansFi,
      }),
    },
  ];
}

function stripFence(raw: string): string {
  const trimmed = raw.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/.exec(trimmed);
  return fenced?.[1]?.trim() ?? trimmed;
}

export function parseGeneration(raw: string): GeneratedClaim | null {
  let value: unknown;
  try {
    value = JSON.parse(stripFence(raw));
  } catch {
    return null;
  }
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const claim = typeof record.claim === "string" ? record.claim.trim() : "";
  const summary = typeof record.summary === "string" ? record.summary.trim() : "";
  const jaaSide = typeof record.jaaSide === "string" ? record.jaaSide.trim() : "";
  if (claim.length < 12 || claim.length > 400) return null;
  if (summary.length < 40 || summary.length > 900) return null;
  if (!jaaSide || jaaSide.length > 240) return null;
  return { claim, summary, jaaSide };
}

export function parsePolarity(raw: string): { aligned: boolean; reason: string } | null {
  let value: unknown;
  try {
    value = JSON.parse(stripFence(raw));
  } catch {
    return null;
  }
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (typeof record.aligned !== "boolean") return null;
  const reason = typeof record.reason === "string" ? record.reason.trim() : "";
  return { aligned: record.aligned, reason };
}

function norm(value: string): string {
  return value
    .toLocaleLowerCase("fi")
    .replace(/[«»"“”]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function titleSides(title: string): { jaa: string; ei: string } {
  const parts = title.split("/");
  return {
    jaa: parts[0]?.trim() ?? "",
    ei: parts.slice(1).join("/").trim(),
  };
}

/** The echoed Jaa side must be the official left-hand alternative, not the Ei side or the whole caption. */
export function jaaEchoMatches(title: string, echoed: string): boolean {
  const sides = titleSides(title);
  const left = norm(sides.jaa);
  const right = norm(sides.ei);
  const echo = norm(echoed);
  if (!left || !echo) return false;
  if (right.length > 2 && echo.includes(right)) return false;
  return echo.includes(left) || left.includes(echo);
}

export function judgePolarity(input: {
  title: string;
  echoedJaa: string;
  modelAligned: boolean;
  modelReason: string;
}): { polarity: "aligned" | "mismatch"; polarityNote: string } {
  const echoOk = jaaEchoMatches(input.title, input.echoedJaa);
  if (input.modelAligned && echoOk) {
    return { polarity: "aligned", polarityNote: input.modelReason };
  }
  const why = !echoOk
    ? "Mallin toistama Jaa-puoli ei vastaa otsikon vinoviivan vasenta puolta."
    : "Tarkistusmerkintä ei vahvistanut Jaa-suuntaa.";
  const reason = input.modelReason ? `${why} ${input.modelReason}` : why;
  return { polarity: "mismatch", polarityNote: reason };
}

export function visibleCopy(vote: {
  questionFi: string;
  backgroundFi: string;
  ai: AiClaimRecord | null;
}): { claim: string; summary: string; fromAi: boolean; summaryFromAi: boolean } {
  const ai = vote.ai;
  const published = Boolean(ai && ai.aiGenerated && ai.reviewed && ai.claim.trim());
  if (!published || !ai) {
    return { claim: vote.questionFi, summary: vote.backgroundFi, fromAi: false, summaryFromAi: false };
  }
  const summary = ai.summary.trim();
  return {
    claim: ai.claim.trim(),
    summary: summary || vote.backgroundFi,
    fromAi: true,
    summaryFromAi: summary.length > 0,
  };
}
