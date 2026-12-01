import { describe, expect, it } from "vitest";
import { decodeAnswers, encodeAnswers, readHashAnswers, shareHash } from "./answers";
import type { UserAnswer } from "./matching";

const sample: Record<number, UserAnswer> = {
  53135: { choice: "jaa", important: true, decisive: true },
  51101: { choice: "ei", important: false, decisive: false },
  55318: { choice: "skip", important: false, decisive: true },
};

describe("answer codec", () => {
  it("round-trips answers without names or free text", () => {
    const encoded = encodeAnswers(sample);
    expect(encoded).toBe("51101.e0,53135.j3,55318.s2");
    expect(encoded).not.toMatch(/[A-ZÅÄÖa-zåäö]{3,}/);
    expect(decodeAnswers(encoded)).toEqual(sample);
  });

  it("reads only the hash parameter v", () => {
    const hash = `#${shareHash(sample)}`;
    expect(readHashAnswers(hash)).toEqual(sample);
    expect(readHashAnswers("#")).toBeNull();
    expect(decodeAnswers("nope,12.x1,9.j4")).toEqual({});
  });
});
