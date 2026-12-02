import { createHash } from "node:crypto";
import type { SourcePacket } from "./claims";

export function sourceHash(packet: SourcePacket): string {
  return createHash("sha256").update(JSON.stringify(packet)).digest("hex");
}
