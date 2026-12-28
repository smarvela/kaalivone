import type { CuratedVote } from "../../content/curated-votes";
import type { BillSource } from "./bill-sources";
import { KIND_NOTE_FI } from "./source-notes";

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
  /** Official text of the bill (or initiative / no-confidence proposal) the claim must come from. */
  sourceKindFi: string;
  sourceDocument: string;
  sourceTextFi: string;
};

export type GeneratedClaim = {
  claim: string;
  summary: string;
  jaaSide: string;
};

export const GENERATION_SYSTEM = [
  "Kirjoitat suomeksi yhden äänestysväitteen eduskunnan äänestyksestä äänestäjälle, joka ei tunne lakiesitystä eikä avaa linkkejä.",
  "Käytä vain paketin tietoja, ennen kaikkea kenttää sourceTextFi, joka on virallinen lähdeteksti. Älä keksi vaikutuksia, lukuja, perusteluja tai taustaa, jota lähdetekstissä ei ole.",
  "Älä käytä verkkohakua, uutisia tai omaa muistitietoa lakiesityksen sisällöstä.",
  "Väitteen napaisuus on sitova: käyttäjän Jaa tarkoittaa täsmälleen samaa kuin eduskuntaäänestyksen Jaa.",
  "Virallisessa otsikossa vinoviivan vasen puoli on Jaa ja oikea puoli on Ei.",
  "Palauta vain JSON-objekti avaimilla claim, summary ja jaaSide.",
  "claim on yksi lyhyt, konkreettinen ja neutraali virke, tavoitteena alle 120 merkkiä ja enintään 160 merkkiä. Se kertoo, mitä käytännössä muuttuu, esimerkiksi «Työttömyysturvan lapsikorotukset poistetaan.» tai «Yleinen arvonlisäverokanta nousee 25,5 prosenttiin.».",
  "Jaa väitteeseen tukee muutosta, ja Jaa hyväksyy claim-virkkeen. Älä kirjoita pelkkää virallista nimikettä, HE-, KAA- tai pykälänumeroita äläkä muotoa «esitys hyväksytään» tai «tulisi hyväksyä». Älä kirjoita kysymystä.",
  "Jos lähdetekstissä on monta muutosta, valitse tärkein ja konkreettisin ja mainitse muut summaryssä. Jos äänestys koskee vain tiettyä lakiehdotusta, väite koskee sitä.",
  "Jos lähdetekstissä on luku, päivämäärä tai prosentti, joka kuuluu väitteen ytimeen, käytä sitä sellaisenaan.",
  "summary on 2–3 virkettä selkokieltä: mitä muuttuu, ketä se koskee ja milloin, vain lähdetekstin mukaan. Älä luettele asiasanoja äläkä toista otsikkoa.",
  "Nimeä päättäjät, viranomaiset, ehdot ja määräajat täsmälleen lähdetekstin mukaan. Älä yhdistä niitä, äläkä anna toimijalle tehtävää, jota lähdetekstissä ei mainita.",
  "jaaSide toistaa lähdepaketin Jaa-vaihtoehdon sanat, ei Ei-vaihtoehtoa eikä koko otsikkoa.",
].join(" ");

export const POLARITY_SYSTEM = [
  "Tarkistat suomenkielisen väitteen kahdella tavalla.",
  "1) Napaisuus: onko väite samansuuntainen eduskuntaäänestyksen Jaa-vaihtoehdon kanssa. aligned on true vain, jos Jaa-vastaus väitteeseen on sama valinta kuin virallinen Jaa, ei virallinen Ei. Jos väite on monitulkintainen, käänteinen tai sisältää molemmat puolet, aligned on false.",
  "2) Lähdetuki: perustuuko väite ja tiivistelmä kokonaan annettuun lähdetekstiin. supported on true vain, jos jokainen väitteen ja tiivistelmän asiasisältö löytyy lähdetekstistä eikä väite lisää siihen mitään. Jos mukana on keksittyä tai lähteestä poikkeavaa tietoa, supported on false.",
  "Ehdotuksen kuvaaminen indikatiivissa tai ehdollisessa muodossa ei ole poikkeama lähteestä, koska väite kertoo, mitä Jaa-ääni saisi aikaan. Äänestyskysymyksessä ja virallisessa otsikossa annetut tiedot ovat sallittuja lähteitä. Poikkeama on vain, jos väite tai tiivistelmä muuttaa lähdetekstin sisältöä, toimijoita, lukuja tai ehtoja.",
  "Käytä vain annettua väitettä, lähdetekstiä, kysymystä ja virallisia Jaa/Ei-kuvauksia. Älä täydennä puuttuvia tietoja.",
  "Palauta vain JSON-objekti avaimilla aligned (boolean), supported (boolean) ja reason (lyhyt suomenkielinen perustelu).",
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
>, source?: BillSource | null): SourcePacket {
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
    sourceKindFi: source ? KIND_NOTE_FI[source.kind] : "",
    sourceDocument: source?.documentTunnus ?? "",
    sourceTextFi: source?.text ?? "",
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
        questionFi: packet.questionFi,
        expectTitle: packet.expectTitle,
        jaaMeansFi: packet.jaaMeansFi,
        eiMeansFi: packet.eiMeansFi,
        sourceKindFi: packet.sourceKindFi,
        sourceTextFi: packet.sourceTextFi,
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
  if (claim.length < 12 || claim.length > 200) return null;
  if (summary.length < 40 || summary.length > 900) return null;
  if (!jaaSide || jaaSide.length > 240) return null;
  return { claim, summary, jaaSide };
}

export function parsePolarity(raw: string): { aligned: boolean; supported: boolean | null; reason: string } | null {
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
  const supported = typeof record.supported === "boolean" ? record.supported : null;
  return { aligned: record.aligned, supported, reason };
}

function norm(value: string): string {
  return value
    .toLocaleLowerCase("fi")
    .replace(/[«»"“”]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function titleSides(title: string): { jaa: string; ei: string } {
  const sep = title.includes("/") ? "/" : ",";
  const parts = title.split(sep);
  return {
    jaa: parts[0]?.trim() ?? "",
    ei: parts.slice(1).join(sep).trim(),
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
  /** Second-pass source check. Omitted for drafts without a source text. */
  modelSupported?: boolean | null;
  modelReason: string;
}): { polarity: "aligned" | "mismatch"; polarityNote: string } {
  const echoOk = jaaEchoMatches(input.title, input.echoedJaa);
  if (input.modelSupported === false) {
    const why = "Väite tai tiivistelmä ei perustu kokonaan lähdetekstiin.";
    return { polarity: "mismatch", polarityNote: input.modelReason ? `${why} ${input.modelReason}` : why };
  }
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
