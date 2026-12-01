import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { kaalivonePrisma?: PrismaClient };

export function getPrisma(): PrismaClient | null {
  if (!process.env.DATABASE_URL) return null;
  if (!globalForPrisma.kaalivonePrisma) {
    globalForPrisma.kaalivonePrisma = new PrismaClient();
  }
  return globalForPrisma.kaalivonePrisma;
}
