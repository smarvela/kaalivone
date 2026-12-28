import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { curatedVotes } from "../../content/curated-votes";
import { billSourceFor, extractRasanenProposal, extractSisaltoKuvaus, textHash, xmlToText, type BillSourceFile } from "./bill-sources";
import { sourceHash } from "./claim-hash";
import {
  GENERATION_SYSTEM,
  POLARITY_SYSTEM,
  emptyClaim,
  generationMessages,
  jaaEchoMatches,
  judgePolarity,
  parseGeneration,
  parsePolarity,
  polarityMessages,
  refreshClaim,
  sourcePacket,
  visibleCopy,
  type AiClaimFile,
} from "./claims";
import { DEFAULT_XAI_MODEL, XAI_CHAT_URL, xaiJsonCompletion } from "./xai";

const claimsFile = JSON.parse(readFileSync(new URL("../../content/ai-claims.json", import.meta.url), "utf8")) as AiClaimFile;
const sourcesFile = JSON.parse(readFileSync(new URL("../../content/bill-sources.json", import.meta.url), "utf8")) as BillSourceFile;

describe("bill sources", () => {
  it("caches an official source text with a matching hash for every curated vote", () => {
    expect(sourcesFile.items.map((item) => item.aanestysId).sort((a, b) => a - b)).toEqual(
      curatedVotes.map((vote) => vote.aanestysId).sort((a, b) => a - b),
    );
    for (const item of sourcesFile.items) {
      expect(item.text.length).toBeGreaterThan(200);
      expect(item.textHash).toBe(textHash(item.text));
      expect(item.sourceUrl).toContain("avoindata.eduskunta.fi/api/v1/tables/VaskiData");
      expect(item.pageUrl).toContain("eduskunta.fi");
    }
  });

  it("cuts the main-content block and the no-confidence proposal out of Vaski XML", () => {
    const xml =
      "<doc><asi:SisaltoKuvaus><sis1:OtsikkoTeksti>ESITYKSEN PÄÄASIALLINEN SISÄLTÖ</sis1:OtsikkoTeksti>" +
      "<sis:KappaleKooste>Lapsikorotukset &amp; muut poistetaan.</sis:KappaleKooste></asi:SisaltoKuvaus><asi:PerusteluOsa>muu</asi:PerusteluOsa></doc>";
    expect(extractSisaltoKuvaus(xml)).toBe("ESITYKSEN PÄÄASIALLINEN SISÄLTÖ\nLapsikorotukset & muut poistetaan.");
    expect(extractSisaltoKuvaus("<doc></doc>")).toBeNull();
    expect(xmlToText("<a>x</a><b>y</b>")).toBe("x y");
    const ptk =
      "<p>Lopuksi päätetään epäluottamuslause-ehdotuksista. 1. Joona Räsänen (sd) ”Eduskunta katsoo.” 2. Mauri Kontu (kesk) ”Muu.”</p>";
    expect(extractRasanenProposal(ptk)).toBe(
      "Lopuksi päätetään epäluottamuslause-ehdotuksista. 1. Joona Räsänen (sd) ”Eduskunta katsoo.”",
    );
    expect(extractRasanenProposal("<p>ei</p>")).toBeNull();
  });
});

describe("ai claim file", () => {
  it("holds a Grok claim for every curated vote and publishes only reviewed aligned claims", () => {
    expect(claimsFile.model).toBe("grok-4.7");
    expect(claimsFile.items.map((item) => item.aanestysId).sort((a, b) => a - b)).toEqual(
      curatedVotes.map((vote) => vote.aanestysId).sort((a, b) => a - b),
    );
    const confidence = claimsFile.items.find((row) => row.aanestysId === 56199);
    expect(confidence?.claim).toBe("Hallitus saa luottamuslauseen vuoden 2026 talousarviosta.");
    let reviewedCount = 0;
    for (const card of curatedVotes) {
      const item = claimsFile.items.find((row) => row.aanestysId === card.aanestysId);
      expect(item?.claim.length).toBeGreaterThan(12);
      expect(item?.claim.length).toBeLessThanOrEqual(200);
      expect(item?.summary.length).toBeGreaterThan(40);
      expect(item?.aiGenerated).toBe(true);
      expect(item?.model).toBe("grok-4.7");
      expect(item?.sourceHash).toBe(sourceHash(sourcePacket(card, billSourceFor(sourcesFile, card.aanestysId))));
      const shown = visibleCopy({ questionFi: card.questionFi, backgroundFi: card.backgroundFi, ai: item ?? null });
      if (item?.reviewed) {
        reviewedCount += 1;
        expect(item.polarity).toBe("aligned");
        expect(shown.fromAi).toBe(true);
        expect(shown.claim).toBe(item.claim);
      } else {
        expect(shown.fromAi).toBe(false);
        expect(shown.claim).toBe(card.questionFi);
      }
    }
    expect(reviewedCount).toBeGreaterThanOrEqual(34);
  });
});

describe("visibleCopy", () => {
  const vote = { questionFi: "Ihmisen kysymys?", backgroundFi: "Ihmisen tausta." };

  it("falls back to the reviewed question while the draft is empty or unpublished", () => {
    expect(visibleCopy({ ...vote, ai: null }).claim).toBe(vote.questionFi);
    const draft = emptyClaim(1, "abc");
    draft.claim = "Malli väittää jotain.";
    draft.summary = "Malli selittää kahdella virkkeellä. Toinen virke tarkentaa.";
    expect(visibleCopy({ ...vote, ai: draft }).fromAi).toBe(false);
    expect(visibleCopy({ ...vote, ai: draft }).claim).toBe(vote.questionFi);
  });

  it("shows a reviewed claim and keeps Jaa text out of the fallback", () => {
    const draft = emptyClaim(1, "abc");
    draft.claim = "Hyväksyisin tämän lakiehdotuksen.";
    draft.summary = "Ehdotus muuttaa lakia. Se äänestettiin täysistunnossa. Jaa hyväksyy ehdotuksen.";
    draft.reviewed = true;
    const copy = visibleCopy({ ...vote, ai: draft });
    expect(copy.fromAi).toBe(true);
    expect(copy.summaryFromAi).toBe(true);
    expect(copy.claim).toBe(draft.claim);
    expect(copy.summary).toBe(draft.summary);
  });
});

describe("polarity", () => {
  const title = "Lakiehdotuksen hyväksyminen / hylkääminen";

  it("accepts the official left-hand side and rejects the Ei side or the whole caption", () => {
    expect(jaaEchoMatches(title, "Lakiehdotuksen hyväksyminen")).toBe(true);
    expect(jaaEchoMatches(title, "hylkääminen")).toBe(false);
    expect(jaaEchoMatches(title, "Lakiehdotuksen hyväksyminen / hylkääminen")).toBe(false);
  });

  it("requires both the echo and the second-pass flag", () => {
    expect(
      judgePolarity({
        title,
        echoedJaa: "Lakiehdotuksen hyväksyminen",
        modelAligned: true,
        modelReason: "Jaa hyväksyy ehdotuksen.",
      }).polarity,
    ).toBe("aligned");
    expect(
      judgePolarity({
        title,
        echoedJaa: "hylkääminen",
        modelAligned: true,
        modelReason: "väärä puoli",
      }).polarity,
    ).toBe("mismatch");
    expect(
      judgePolarity({
        title,
        echoedJaa: "Lakiehdotuksen hyväksyminen",
        modelAligned: false,
        modelReason: "väite on käänteinen",
      }).polarity,
    ).toBe("mismatch");
  });

  it("flags a claim the source text does not support, even when the polarity is right", () => {
    const judged = judgePolarity({
      title,
      echoedJaa: "Lakiehdotuksen hyväksyminen",
      modelAligned: true,
      modelSupported: false,
      modelReason: "Summa puuttuu lähteestä.",
    });
    expect(judged.polarity).toBe("mismatch");
    expect(judged.polarityNote).toContain("lähdetekstiin");
    expect(
      judgePolarity({ title, echoedJaa: "Lakiehdotuksen hyväksyminen", modelAligned: true, modelSupported: true, modelReason: "ok" }).polarity,
    ).toBe("aligned");
  });

  it("drops reviewed when the source packet changes", () => {
    const existing = emptyClaim(1, "old");
    existing.claim = "Vanha väite, joka on tarkistettu.";
    existing.reviewed = true;
    existing.polarity = "aligned";
    const next = refreshClaim(existing, 1, "new");
    expect(next.reviewed).toBe(false);
    expect(next.polarity).toBe("unchecked");
    expect(next.claim).toBe(existing.claim);
  });
});

describe("prompts and parsing", () => {
  it("grounds generation in the packet and forbids invented facts", () => {
    const packet = sourcePacket(curatedVotes[0]!, billSourceFor(sourcesFile, curatedVotes[0]!.aanestysId));
    const messages = generationMessages(packet);
    expect(packet.sourceTextFi).toContain("ESITYKSEN PÄÄASIALLINEN SISÄLTÖ");
    expect(messages[1]?.content).toContain(packet.sourceTextFi.split("\n")[1]!);
    expect(GENERATION_SYSTEM).toContain("sourceTextFi");
    expect(GENERATION_SYSTEM).toContain("alle 120 merkkiä");
    expect(GENERATION_SYSTEM).toContain("Älä keksi");
    expect(GENERATION_SYSTEM).toContain("vinoviivan vasen puoli on Jaa");
    expect(messages[1]?.content).toContain(packet.expectTitle);
    expect(messages[1]?.content).not.toContain("kaalivone.answers");
    expect(POLARITY_SYSTEM).toContain("aligned on true vain");
    const generated = {
      claim: "Hyväksyisin hallituksen esityksen.",
      summary: "Ehdotus koskee lakia. Jaa on otsikon vasen puoli. Ei hylkää sen.",
      jaaSide: "Lakiehdotuksen hyväksyminen",
    };
    expect(polarityMessages(packet, generated)[1]?.content).toContain(packet.jaaMeansFi);
    expect(polarityMessages(packet, generated)[1]?.content).toContain(packet.sourceTextFi.split("\n")[1]!);
    expect(POLARITY_SYSTEM).toContain("supported on true vain");
  });

  it("rejects malformed model output", () => {
    expect(parseGeneration("ei json")).toBeNull();
    expect(parseGeneration(JSON.stringify({ claim: "lyhyt", summary: "liian lyhyt", jaaSide: "Jaa" }))).toBeNull();
    const ok = parseGeneration(
      "```json\n" +
        JSON.stringify({
          claim: "Hyväksyisin tämän lakiehdotuksen.",
          summary: "Ehdotus muuttaa lakia paketissa kerrotulla tavalla. Jaa on hyväksyminen. Ei on hylkääminen.",
          jaaSide: "Lakiehdotuksen hyväksyminen",
        }) +
        "\n```",
    );
    expect(ok?.jaaSide).toBe("Lakiehdotuksen hyväksyminen");
    expect(parsePolarity(JSON.stringify({ aligned: false, reason: "käänteinen" }))).toEqual({
      aligned: false,
      supported: null,
      reason: "käänteinen",
    });
    expect(parsePolarity(JSON.stringify({ aligned: true, supported: false, reason: "keksitty" }))?.supported).toBe(false);
    expect(parseGeneration(JSON.stringify({ claim: "x".repeat(201), summary: "y".repeat(60), jaaSide: "Jaa" }))).toBeNull();
  });
});

describe("xai client", () => {
  it("posts to the chat completions API without tools and uses the configured model", async () => {
    const fetchImpl = vi.fn(async () => ({
      ok: true,
      json: async () => ({ choices: [{ message: { content: "{\"ok\":true}" } }] }),
    }));
    const content = await xaiJsonCompletion({
      apiKey: "test-key",
      model: DEFAULT_XAI_MODEL,
      messages: [{ role: "user", content: "paketti" }],
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(content).toContain("ok");
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(XAI_CHAT_URL);
    expect(String(init.headers && (init.headers as Record<string, string>).authorization)).toBe("Bearer test-key");
    const body = JSON.parse(String(init.body));
    expect(body.model).toBe("grok-4.7");
    expect(body.tools).toBeUndefined();
    expect(body.response_format).toEqual({ type: "json_object" });
    expect(JSON.stringify(body)).not.toContain("kaalivone.answers");
  });

  it("reports token usage to the caller without logging it", async () => {
    const fetchImpl = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: "{}" } }],
        usage: { prompt_tokens: 120, completion_tokens: 30, completion_tokens_details: { reasoning_tokens: 20 } },
      }),
    }));
    const onUsage = vi.fn();
    await xaiJsonCompletion({
      apiKey: "test-key",
      model: "grok-4.7",
      messages: [{ role: "user", content: "x" }],
      fetchImpl: fetchImpl as unknown as typeof fetch,
      onUsage,
    });
    expect(onUsage).toHaveBeenCalledWith({ promptTokens: 120, completionTokens: 30, reasoningTokens: 20 });
  });

  it("does not include the response body in an error", async () => {
    const fetchImpl = vi.fn(async () => ({ ok: false, status: 401, json: async () => ({}) }));
    await expect(
      xaiJsonCompletion({
        apiKey: "secret-key",
        model: "grok-4.7",
        messages: [{ role: "user", content: "x" }],
        fetchImpl: fetchImpl as unknown as typeof fetch,
      }),
    ).rejects.toThrow("xAI request failed (401)");
  });
});
