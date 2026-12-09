/**
 * Which driver a connection string gets (the move off Neon, Dec 2026; the same rule as Institrace's lib/db/driver.ts).
 * A Neon host (`*.neon.tech`) keeps @prisma/adapter-neon, which speaks to Neon's proxy over WebSocket or HTTP. Any
 * other host is our own database server (db.institrace.co.uk, PgBouncer over TCP with TLS): @prisma/adapter-pg with a
 * pg Pool. The choice follows DATABASE_URL alone, so the move is the URL change and nothing else, and while the URL
 * names Neon nothing changes. An address that does not parse keeps Neon's driver, as before this file. Pure
 * (tests/db-driver.test.mjs).
 */
export type DbDriver = "neon" | "pg";

/** Neon's endpoints, pooled or direct: ep-<name>[-pooler].<region>.aws.neon.tech. */
export function isNeonHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/\.$/, "");
  return h === "neon.tech" || h.endsWith(".neon.tech");
}

export function driverFor(connectionString: string | undefined): DbDriver {
  if (!connectionString) return "neon";
  try {
    return isNeonHost(new URL(connectionString).hostname) ? "neon" : "pg";
  } catch {
    return "neon";
  }
}
