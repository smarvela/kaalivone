import { fi, type Messages } from "./fi";

/** Swedish can be added as another catalog that satisfies Messages. */
export type Locale = "fi" | "sv";

const catalogs: Record<"fi", Messages> & Partial<Record<Locale, Messages>> = { fi };

export function getMessages(locale: Locale = "fi"): Messages {
  return catalogs[locale] ?? fi;
}
