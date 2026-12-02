/**
 * Short Finnish notes about where a claim's source text comes from.
 * Kept out of bill-sources.ts so the browser bundle never loads node:crypto:
 * the vote card imports claims.ts, and claims.ts needs these notes.
 */
export type BillSourceKind = "he-sisalto" | "kaa-valiokunta" | "luottamuslause-ptk";

export const KIND_NOTE_FI: Record<BillSourceKind, string> = {
  "he-sisalto":
    "Hallituksen esityksen kohta «Esityksen pääasiallinen sisältö» eduskunnan avoimesta datasta. Valiokunta on voinut muuttaa ehdotusta käsittelyssä. Äänestys voi koskea vain osaa esityksen lakiehdotuksista, jolloin otsikko ja kysymys kertovat rajauksen.",
  "kaa-valiokunta":
    "Kansalaisaloitteen sisällön kuvaus lakivaliokunnan mietinnössä. Jaa tarkoittaa aloitteen hyväksymistä, Ei sen hylkäämistä.",
  "luottamuslause-ptk":
    "Täysistunnon pöytäkirjan kohta, jossa on Joona Räsäsen epäluottamuslauseehdotus valtioneuvostolle talousarvion hyväksymisen jälkeen. Jaa on luottamuslause valtioneuvostolle eli ehdotuksen hylkääminen. Ei tukee Räsäsen epäluottamuslausetta.",
};
