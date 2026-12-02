import { readFileSync, writeFileSync } from "node:fs";
import { curatedVotes } from "../content/curated-votes";
import { billSourceFor, type BillSourceFile } from "../src/lib/bill-sources";
import { sourceHash } from "../src/lib/claim-hash";
import {
  emptyClaim,
  generationMessages,
  judgePolarity,
  parseGeneration,
  parsePolarity,
  polarityMessages,
  refreshClaim,
  sourcePacket,
  type AiClaimFile,
  type AiClaimRecord,
} from "../src/lib/claims";
import { DEFAULT_XAI_MODEL, xaiJsonCompletion, type XaiUsage } from "../src/lib/xai";

const CLAIM_PATH = new URL("../content/ai-claims.json", import.meta.url);
const SOURCE_PATH = new URL("../content/bill-sources.json", import.meta.url);

/** grok-4.7 list prices per 1M tokens (docs.x.ai pricing, prompts under 200k tokens). Reasoning tokens bill as output. */
const INPUT_USD_PER_M = 2;
const OUTPUT_USD_PER_M = 6;

function readSources(): BillSourceFile {
  try {
    return JSON.parse(readFileSync(SOURCE_PATH, "utf8")) as BillSourceFile;
  } catch {
    return { items: [] };
  }
}

function readEnvValue(name: string): string | undefined {
  const fromProcess = process.env[name]?.trim();
  if (fromProcess) return fromProcess;
  try {
    const text = readFileSync(new URL("../.env", import.meta.url), "utf8");
    for (const line of text.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq < 0) continue;
      if (trimmed.slice(0, eq).trim() !== name) continue;
      let value = trimmed.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      return value.trim() || undefined;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function readClaims(): AiClaimFile {
  try {
    const parsed = JSON.parse(readFileSync(CLAIM_PATH, "utf8")) as AiClaimFile;
    return { model: parsed.model ?? null, generatedAt: parsed.generatedAt ?? null, items: parsed.items ?? [] };
  } catch {
    return { model: null, generatedAt: null, items: [] };
  }
}

export function refreshPlaceholders(existing: AiClaimFile, sources: BillSourceFile = readSources()): AiClaimFile {
  const byId = new Map(existing.items.map((item) => [item.aanestysId, item]));
  const items: AiClaimRecord[] = curatedVotes.map((card) => {
    const hash = sourceHash(sourcePacket(card, billSourceFor(sources, card.aanestysId)));
    return refreshClaim(byId.get(card.aanestysId), card.aanestysId, hash);
  });
  return { model: existing.model, generatedAt: existing.generatedAt, items };
}

function writeClaims(file: AiClaimFile): void {
  writeFileSync(CLAIM_PATH, `${JSON.stringify(file, null, 2)}\n`);
}

async function main(): Promise<void> {
  const apiKey = readEnvValue("XAI_API_KEY");
  const model = readEnvValue("XAI_MODEL") || DEFAULT_XAI_MODEL;
  const sources = readSources();
  const refreshed = refreshPlaceholders(readClaims(), sources);
  const budget = Number(process.env.XAI_BUDGET_USD ?? "4.5");
  const usage: XaiUsage = { promptTokens: 0, completionTokens: 0, reasoningTokens: 0 };
  const spent = (): number => (usage.promptTokens * INPUT_USD_PER_M + usage.completionTokens * OUTPUT_USD_PER_M) / 1_000_000;
  const onUsage = (u: XaiUsage): void => {
    usage.promptTokens += u.promptTokens;
    usage.completionTokens += u.completionTokens;
    usage.reasoningTokens += u.reasoningTokens;
    if (spent() > budget) throw new Error(`Stopped: estimated cost ${spent().toFixed(2)} USD passed the ${budget} USD cap.`);
  };
  const skipped: number[] = [];
  if (!apiKey) {
    writeClaims(refreshed);
    console.error("XAI_API_KEY is not set. No request was sent. Claim and summary were left unchanged.");
    process.exitCode = 1;
    return;
  }

  const today = new Date().toISOString().slice(0, 10);
  const next: AiClaimFile = { model, generatedAt: new Date().toISOString(), items: refreshed.items.map((item) => ({ ...item })) };
  for (const card of curatedVotes) {
    const source = billSourceFor(sources, card.aanestysId);
    if (!source) {
      // No official text: do not let the model write from the title alone.
      skipped.push(card.aanestysId);
      continue;
    }
    const packet = sourcePacket(card, source);
    const hash = sourceHash(packet);
    const index = next.items.findIndex((item) => item.aanestysId === card.aanestysId);
    const current = next.items[index] ?? emptyClaim(card.aanestysId, hash);
    if (current.reviewed && current.claim.trim() && current.sourceHash === hash) continue;
    const generatedRaw = await xaiJsonCompletion({
      apiKey,
      model,
      messages: generationMessages(packet),
      onUsage,
    });
    const generated = parseGeneration(generatedRaw);
    if (!generated) throw new Error(`Generation for ${card.aanestysId} was not usable JSON.`);
    const polarityRaw = await xaiJsonCompletion({
      apiKey,
      model,
      messages: polarityMessages(packet, generated),
      onUsage,
    });
    const polarity = parsePolarity(polarityRaw);
    if (!polarity) throw new Error(`Polarity check for ${card.aanestysId} was not usable JSON.`);
    const judged = judgePolarity({
      title: card.expectTitle,
      echoedJaa: generated.jaaSide,
      modelAligned: polarity.aligned,
      modelSupported: polarity.supported,
      modelReason: polarity.reason,
    });
    next.items[index] = {
      aanestysId: card.aanestysId,
      claim: generated.claim,
      summary: generated.summary,
      aiGenerated: true,
      reviewed: false,
      model,
      generatedOn: today,
      sourceHash: hash,
      polarity: judged.polarity,
      polarityNote: judged.polarityNote,
    };
    writeClaims(next);
  }
  writeClaims(next);
  const mismatches = next.items.filter((item) => item.polarity === "mismatch").length;
  console.log(`Wrote ${next.items.length} claims with ${model}. Polarity mismatches: ${mismatches}. reviewed stays false until a human checks them.`);
  console.log(
    `Tokens: input ${usage.promptTokens}, output ${usage.completionTokens} (reasoning ${usage.reasoningTokens}). Estimated cost ${spent().toFixed(3)} USD.`,
  );
  if (skipped.length > 0) {
    console.error(`No source text for ${skipped.join(", ")}. Run npm run fetch-sources. Those rows were left unchanged.`);
    process.exitCode = 1;
  }
}

const entry = process.argv[1] ?? "";
if (entry.endsWith("summarize.ts") || entry.endsWith("summarize.js")) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "summarize failed";
    console.error(message);
    process.exitCode = 1;
  });
}
