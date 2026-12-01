import { readFileSync, writeFileSync } from "node:fs";
import { curatedVotes } from "../content/curated-votes";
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
import { DEFAULT_XAI_MODEL, xaiJsonCompletion } from "../src/lib/xai";

const CLAIM_PATH = new URL("../content/ai-claims.json", import.meta.url);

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

export function refreshPlaceholders(existing: AiClaimFile): AiClaimFile {
  const byId = new Map(existing.items.map((item) => [item.aanestysId, item]));
  const items: AiClaimRecord[] = curatedVotes.map((card) => {
    const hash = sourceHash(sourcePacket(card));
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
  const refreshed = refreshPlaceholders(readClaims());
  if (!apiKey) {
    writeClaims(refreshed);
    console.error("XAI_API_KEY is not set. No request was sent. Claim and summary were left unchanged.");
    process.exitCode = 1;
    return;
  }

  const today = new Date().toISOString().slice(0, 10);
  const next: AiClaimFile = { model, generatedAt: new Date().toISOString(), items: refreshed.items.map((item) => ({ ...item })) };
  for (const card of curatedVotes) {
    const packet = sourcePacket(card);
    const hash = sourceHash(packet);
    const index = next.items.findIndex((item) => item.aanestysId === card.aanestysId);
    const current = next.items[index] ?? emptyClaim(card.aanestysId, hash);
    if (current.reviewed && current.claim.trim() && current.sourceHash === hash) continue;
    const generatedRaw = await xaiJsonCompletion({
      apiKey,
      model,
      messages: generationMessages(packet),
    });
    const generated = parseGeneration(generatedRaw);
    if (!generated) throw new Error(`Generation for ${card.aanestysId} was not usable JSON.`);
    const polarityRaw = await xaiJsonCompletion({
      apiKey,
      model,
      messages: polarityMessages(packet, generated),
    });
    const polarity = parsePolarity(polarityRaw);
    if (!polarity) throw new Error(`Polarity check for ${card.aanestysId} was not usable JSON.`);
    const judged = judgePolarity({
      title: card.expectTitle,
      echoedJaa: generated.jaaSide,
      modelAligned: polarity.aligned,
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
}

const entry = process.argv[1] ?? "";
if (entry.endsWith("summarize.ts") || entry.endsWith("summarize.js")) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "summarize failed";
    console.error(message);
    process.exitCode = 1;
  });
}
