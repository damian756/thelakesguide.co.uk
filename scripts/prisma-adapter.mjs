// The Prisma adapter for a script, following DATABASE_URL's host as lib/prisma.ts does (lib/db/driver.ts; the move
// off Neon, Dec 2026): a Neon host keeps @prisma/adapter-neon; our own database server gets @prisma/adapter-pg over TCP.
//
//   import { prismaAdapter } from "./prisma-adapter.mjs";
//   const prisma = new PrismaClient({ adapter: prismaAdapter(process.env.DATABASE_URL) });
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaPg } from "@prisma/adapter-pg";

export function isNeonUrl(connectionString) {
  if (!connectionString) return true;
  try {
    const h = new URL(connectionString).hostname.toLowerCase().replace(/\.$/, "");
    return h === "neon.tech" || h.endsWith(".neon.tech");
  } catch {
    return true;
  }
}

export function prismaAdapter(connectionString) {
  if (isNeonUrl(connectionString)) return new PrismaNeon({ connectionString });
  return new PrismaPg({ connectionString, max: 5, connectionTimeoutMillis: 10_000, allowExitOnIdle: true });
}
