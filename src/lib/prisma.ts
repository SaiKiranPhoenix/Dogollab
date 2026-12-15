import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  pgPool: Pool | undefined;
};

function createPrismaClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL environment variable is not set");
  }

  const pool =
    globalForPrisma.pgPool ??
    new Pool({
      connectionString,
    });

  if (process.env.NODE_ENV !== "production") {
    globalForPrisma.pgPool = pool;
  }

  const adapter = new PrismaPg(pool);
  return new PrismaClient({ adapter });
}

function hasCurrentModels(client: PrismaClient | undefined): client is PrismaClient {
  if (!client) {
    return false;
  }
  const record = client as unknown as Record<string, unknown>;
  return (
    typeof record.documentInvite !== "undefined" &&
    typeof record.documentLink !== "undefined" &&
    typeof record.documentCrdtUpdate !== "undefined" &&
    typeof record.documentComment !== "undefined" &&
    typeof record.documentVersion !== "undefined" &&
    typeof record.documentPin !== "undefined" &&
    typeof record.analyticsEvent !== "undefined"
  );
}

export const prisma = hasCurrentModels(globalForPrisma.prisma)
  ? globalForPrisma.prisma
  : createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
