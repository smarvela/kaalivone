import type { UserAnswer, UserChoice } from "./matching";

export const ANSWER_STORAGE_KEY = "kaalivone.answers.v1";

const CHOICE: Record<string, UserChoice> = { j: "jaa", e: "ei", s: "skip" };

/** Compact form kept in the URL hash. The hash is not sent to the server. */
export function encodeAnswers(answers: Readonly<Record<number, UserAnswer | undefined>>): string {
  const ids = Object.keys(answers)
    .map((id) => Number(id))
    .filter((id) => Number.isInteger(id) && answers[id])
    .sort((a, b) => a - b);
  return ids
    .map((id) => {
      const answer = answers[id];
      if (!answer) return "";
      const choice = answer.choice === "jaa" ? "j" : answer.choice === "ei" ? "e" : "s";
      const flags = (answer.important ? 1 : 0) + (answer.decisive ? 2 : 0);
      return `${id}.${choice}${flags}`;
    })
    .filter(Boolean)
    .join(",");
}

export function decodeAnswers(raw: string): Record<number, UserAnswer> {
  const out: Record<number, UserAnswer> = {};
  if (!raw) return out;
  for (const token of raw.split(",")) {
    const match = /^(\d+)\.([jes])([0-3])$/.exec(token.trim());
    if (!match) continue;
    const flags = Number(match[3]);
    out[Number(match[1])] = {
      choice: CHOICE[match[2]] ?? "skip",
      important: (flags & 1) === 1,
      decisive: (flags & 2) === 2,
    };
  }
  return out;
}

export function readHashAnswers(hash: string): Record<number, UserAnswer> | null {
  const body = hash.startsWith("#") ? hash.slice(1) : hash;
  const params = new URLSearchParams(body);
  const raw = params.get("v");
  if (raw === null || raw === "") return null;
  return decodeAnswers(raw);
}

export function shareHash(answers: Readonly<Record<number, UserAnswer | undefined>>): string {
  return `v=${encodeAnswers(answers)}`;
}

export function loadStoredAnswers(): Record<number, UserAnswer> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(ANSWER_STORAGE_KEY);
    if (!raw) return {};
    return decodeAnswers(raw);
  } catch {
    return {};
  }
}

export function storeAnswers(answers: Readonly<Record<number, UserAnswer | undefined>>): void {
  if (typeof window === "undefined") return;
  const encoded = encodeAnswers(answers);
  if (!encoded) window.localStorage.removeItem(ANSWER_STORAGE_KEY);
  else window.localStorage.setItem(ANSWER_STORAGE_KEY, encoded);
}

export function clearStoredAnswers(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(ANSWER_STORAGE_KEY);
}

/** A shared hash is only a view. It must not be written unless the user saves it. */
export function resolveDisplayedAnswers(
  hash: string,
  stored: Readonly<Record<number, UserAnswer | undefined>>,
): { source: "hash" | "storage"; answers: Record<number, UserAnswer> } {
  const fromHash = readHashAnswers(hash);
  if (fromHash) return { source: "hash", answers: fromHash };
  const answers: Record<number, UserAnswer> = {};
  for (const [id, answer] of Object.entries(stored)) {
    if (answer) answers[Number(id)] = answer;
  }
  return { source: "storage", answers };
}

/** True when saving the shared view would discard a different set already in the browser. */
export function wouldReplaceStoredAnswers(
  stored: Readonly<Record<number, UserAnswer | undefined>>,
  incoming: Readonly<Record<number, UserAnswer | undefined>>,
): boolean {
  const saved = encodeAnswers(stored);
  if (!saved) return false;
  return saved !== encodeAnswers(incoming);
}
