import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ANSWER_STORAGE_KEY,
  clearStoredAnswers,
  decodeAnswers,
  encodeAnswers,
  loadStoredAnswers,
  readHashAnswers,
  resolveDisplayedAnswers,
  shareHash,
  storeAnswers,
  wouldReplaceStoredAnswers,
} from "./answers";
import type { UserAnswer } from "./matching";

const sample: Record<number, UserAnswer> = {
  53135: { choice: "jaa", important: true, decisive: true },
  51101: { choice: "ei", important: false, decisive: false },
  55318: { choice: "skip", important: false, decisive: true },
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("answer codec", () => {
  it("round-trips answers without names or free text", () => {
    const encoded = encodeAnswers(sample);
    expect(encoded).toBe("51101.e0,53135.j3,55318.s2");
    expect(encoded).not.toMatch(/[A-ZÅÄÖa-zåäö]{3,}/);
    expect(decodeAnswers(encoded)).toEqual(sample);
  });

  it("clears choices, weights and decisive marks from storage", () => {
    const memory = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => memory.get(key) ?? null,
        setItem: (key: string, value: string) => memory.set(key, value),
        removeItem: (key: string) => memory.delete(key),
      },
    });
    storeAnswers(sample);
    expect(memory.get(ANSWER_STORAGE_KEY)).toBe("51101.e0,53135.j3,55318.s2");
    clearStoredAnswers();
    expect(memory.has(ANSWER_STORAGE_KEY)).toBe(false);
    expect(loadStoredAnswers()).toEqual({});
  });

  it("shows a shared hash without writing over saved answers", () => {
    const stored = { ...sample };
    const hash = "#v=53135.e1";
    const view = resolveDisplayedAnswers(hash, stored);
    expect(view.source).toBe("hash");
    expect(view.answers).toEqual({ 53135: { choice: "ei", important: true, decisive: false } });
    expect(stored).toEqual(sample);
    expect(wouldReplaceStoredAnswers(stored, view.answers)).toBe(true);
    expect(wouldReplaceStoredAnswers({}, view.answers)).toBe(false);
    expect(wouldReplaceStoredAnswers(view.answers, view.answers)).toBe(false);
    expect(resolveDisplayedAnswers("", stored)).toEqual({ source: "storage", answers: stored });
  });

  it("reads only the hash parameter v", () => {
    const hash = `#${shareHash(sample)}`;
    expect(readHashAnswers(hash)).toEqual(sample);
    expect(readHashAnswers("#")).toBeNull();
    expect(decodeAnswers("nope,12.x1,9.j4")).toEqual({});
  });
});
