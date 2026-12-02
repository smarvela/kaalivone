import { createHash } from "node:crypto";

/**
 * Official source text for one vote card, fetched from the Eduskunta open data (VaskiData, PTK).
 * The text is cached in content/bill-sources.json so claim generation is reproducible and reviewable.
 */
export type BillSourceKind = "he-sisalto" | "kaa-valiokunta" | "luottamuslause-ptk";

export type BillSource = {
  aanestysId: number;
  /** Case id from the vote card, e.g. "HE 39/2023 vp". */
  tunnus: string;
  /** Document the text was cut from, e.g. "HE 39/2023 vp" or "LaVM 4/2025 vp". */
  documentTunnus: string;
  kind: BillSourceKind;
  vaskiId: string;
  vaskiCreated: string;
  /** Open data API query that returns the document XML. */
  sourceUrl: string;
  /** Human-readable eduskunta.fi page of the vote (from the curated card). */
  pageUrl: string;
  text: string;
  textHash: string;
};

export type BillSourceFile = { items: BillSource[] };

export const KIND_NOTE_FI: Record<BillSourceKind, string> = {
  "he-sisalto":
    "Hallituksen esityksen kohta «Esityksen pääasiallinen sisältö» eduskunnan avoimesta datasta. Valiokunta on voinut muuttaa ehdotusta käsittelyssä. Äänestys voi koskea vain osaa esityksen lakiehdotuksista, jolloin otsikko ja kysymys kertovat rajauksen.",
  "kaa-valiokunta":
    "Kansalaisaloitteen sisällön kuvaus lakivaliokunnan mietinnössä. Jaa tarkoittaa aloitteen hyväksymistä, Ei sen hylkäämistä.",
  "luottamuslause-ptk":
    "Täysistunnon pöytäkirjan kohta, jossa on Joona Räsäsen epäluottamuslauseehdotus valtioneuvostolle talousarvion hyväksymisen jälkeen. Jaa on luottamuslause valtioneuvostolle eli ehdotuksen hylkääminen. Ei tukee Räsäsen epäluottamuslausetta.",
};

export function textHash(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

export function billSourceFor(file: BillSourceFile | null | undefined, aanestysId: number): BillSource | null {
  return file?.items.find((item) => item.aanestysId === aanestysId) ?? null;
}

function decodeEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

/** Plain text from a Vaski XML fragment. Paragraph and heading ends become line breaks. */
export function xmlToText(xml: string): string {
  const withBreaks = xml
    .replace(/<\/(?:[\w]+:)?(?:KappaleKooste|SaadosKappaleKooste|OtsikkoTeksti|LukuOtsikko|ValiotsikkoTeksti|Pykala|MomenttiKooste|tau:row|row)>/g, "\n")
    .replace(/<\/(?:[\w]+:)?entry>/g, " | ")
    .replace(/<br\s*\/?>/g, "\n");
  const text = decodeEntities(withBreaks.replace(/<[^>]+>/g, " "));
  return text
    .split("\n")
    .map((line) => line.replace(/[ \t\u00a0]+/g, " ").trim())
    .filter((line) => line.length > 0)
    .join("\n");
}

/** The «Esityksen pääasiallinen sisältö» block of a government proposal (or the initiative summary in a committee report). */
export function extractSisaltoKuvaus(xml: string): string | null {
  const match = xml.match(/<asi:SisaltoKuvaus[^>]*>([\s\S]*?)<\/asi:SisaltoKuvaus>/);
  if (!match?.[1]) return null;
  const text = xmlToText(match[1]);
  return text.length > 0 ? text : null;
}

/**
 * The no-confidence proposal text in the plenary record: the lead sentence and the first proposal
 * (Joona Räsänen), up to the second proposal.
 */
export function extractRasanenProposal(xml: string): string | null {
  const text = xmlToText(xml).replace(/\n/g, " ");
  const start = text.indexOf("Lopuksi päätetään epäluottamuslause-ehdotuksista");
  if (start < 0) return null;
  const second = text.indexOf(" 2. Mauri Kontu", start);
  if (second < 0) return null;
  return text.slice(start, second).replace(/\s+/g, " ").trim();
}
