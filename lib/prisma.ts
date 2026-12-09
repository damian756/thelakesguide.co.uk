import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaPg } from "@prisma/adapter-pg";
import { attachDatabasePool } from "@vercel/functions";
import { driverFor } from "./db/driver";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const connectionString = process.env.DATABASE_URL || "postgresql://localhost:5432/lakes_guide?schema=public";

/**
 * Our own database server's pool (the move off Neon, Dec 2026): adapter-pg builds a pg Pool in connect(), and on
 * Vercel it goes to attachDatabasePool, so idle connections close instead of staying open while a function is frozen.
 */
class AttachedPrismaPg extends PrismaPg {
  override async connect() {
    const adapter = await super.connect();
    attachDatabasePool(adapter.underlyingDriver());
    return adapter;
  }
}

/**
 * The driver follows the address's host (lib/db/driver.ts): a Neon host keeps @prisma/adapter-neon exactly as before;
 * any other host is our own server (db.institrace.co.uk) through PgBouncer over TCP with TLS. So the move is the
 * DATABASE_URL change alone.
 */
function createAdapter() {
  if (driverFor(connectionString) === "neon") return new PrismaNeon({ connectionString });
  const config = {
    connectionString,
    application_name: "lakes-guide",
    // Connections per process: 5 on Vercel, 10 for a local dev server or script. PgBouncer takes thousands of clients.
    max: Number(process.env.PRISMA_POOL_MAX ?? (process.env.VERCEL ? 5 : 10)),
    idleTimeoutMillis: process.env.VERCEL ? 10_000 : 30_000,
    // A server that does not answer fails the query in 10 s instead of holding the page until the function's limit.
    connectionTimeoutMillis: 10_000,
    // A script ends when its work is done, not when the idle connections close.
    allowExitOnIdle: !process.env.VERCEL,
  };
  return process.env.VERCEL ? new AttachedPrismaPg(config) : new PrismaPg(config);
}

export const prisma =
  globalForPrisma.prisma ?? new PrismaClient({ adapter: createAdapter() });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export default prisma;
