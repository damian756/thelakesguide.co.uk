// The database driver follows DATABASE_URL's host (lib/db/driver.ts; the move off Neon, Dec 2026). A Neon address keeps
// @prisma/adapter-neon exactly as before; our own server (db.institrace.co.uk) gets @prisma/adapter-pg.
// Run: node --test tests/db-driver.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { driverFor, isNeonHost } from "../lib/db/driver.ts";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => readFileSync(join(ROOT, p), "utf8");

test("Neon addresses keep Neon's driver; any other host gets pg", () => {
  assert.equal(driverFor("postgresql://u:p@ep-quiet-sky-abc123-pooler.eu-west-2.aws.neon.tech/neondb?sslmode=require"), "neon");
  assert.equal(driverFor("postgresql://u:p@ep-quiet-sky-abc123.eu-west-2.aws.neon.tech/neondb"), "neon");
  assert.equal(driverFor("postgresql://u:p@db.institrace.co.uk:6432/site?sslmode=verify-full"), "pg");
  assert.equal(driverFor("postgresql://localhost:5432/site"), "pg");
  assert.equal(driverFor(undefined), "neon");
  assert.equal(driverFor("not a url"), "neon");
  assert.equal(isNeonHost("EP-X.AWS.NEON.TECH."), true);
  assert.equal(isNeonHost("neon.tech.example.com"), false);
});

test("lib/prisma.ts keeps PrismaNeon for Neon and uses PrismaPg otherwise", () => {
  const src = read("lib/prisma.ts");
  assert.match(src, /if \(driverFor\(connectionString\) === "neon"\) return new PrismaNeon\(\{ connectionString \}\);/);
  assert.match(src, /new AttachedPrismaPg\(config\) : new PrismaPg\(config\)/);
  assert.match(src, /attachDatabasePool\(adapter\.underlyingDriver\(\)\)/);
});

test("@prisma/adapter-pg is the same release as @prisma/client", () => {
  const pkg = JSON.parse(read("package.json"));
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  for (const name of ["@prisma/adapter-pg", "pg", "@vercel/functions"]) assert.ok(deps[name], `${name} is a dependency`);
  // The release the lockfile installs (what Vercel builds with), not the range in package.json.
  const lock = JSON.parse(read("package-lock.json")).packages;
  assert.equal(lock["node_modules/@prisma/adapter-pg"].version, lock["node_modules/@prisma/client"].version);
});

test("nothing else builds Neon's own driver", () => {
  // Neon's driver is used only where the host has been checked first.
  const allowed = new Set(["lib/prisma.ts", "lib/db/driver.ts", "lib/db.ts", "middleware.ts", "proxy.ts", "scripts/prisma-adapter.mjs"]);
  const hits = [];
  const visit = (dir) => {
    if (!existsSync(join(ROOT, dir))) return;
    for (const name of readdirSync(join(ROOT, dir))) {
      if (name === "node_modules" || name === ".next" || name.startsWith(".")) continue;
      const p = join(dir, name);
      if (statSync(join(ROOT, p)).isDirectory()) visit(p);
      else if (/\.(tsx?|jsx?|mjs|cjs)$/.test(name)) {
        const rel = relative(ROOT, join(ROOT, p)).split(sep).join("/");
        if (allowed.has(rel) || rel.startsWith("tests/")) continue;
        if (/@neondatabase\/serverless|@prisma\/adapter-neon/.test(read(rel))) hits.push(rel);
      }
    }
  };
  for (const d of ["app", "components", "lib", "scripts", "prisma"]) visit(d);
  for (const f of ["middleware.ts", "proxy.ts"]) {
    if (!existsSync(join(ROOT, f))) continue;
    const src = read(f);
    if (/@neondatabase\/serverless/.test(src)) assert.match(src, /driverFor\(/, `${f} checks the host before using Neon's driver`);
  }
  assert.deepEqual(hits, []);
});

test("no database write is left running on its own in a route", () => {
  // A write started and not awaited is dropped when the function stops; over our database server's TCP pool that
  // happens before it is sent (9 Dec 2026: listing views and outbound clicks). Await it, or hand it to after().
  const hits = [];
  const visit = (dir) => {
    if (!existsSync(join(ROOT, dir))) return;
    for (const name of readdirSync(join(ROOT, dir))) {
      const p = join(dir, name);
      if (statSync(join(ROOT, p)).isDirectory()) visit(p);
      else if (/\.tsx?$/.test(name)) {
        const rel = relative(ROOT, join(ROOT, p)).split(sep).join("/");
        const lines = read(rel).replace(/\r\n/g, "\n").split("\n");
        lines.forEach((line, i) => {
          if (!/^\s*prisma\.[A-Za-z]+/.test(line)) return;
          // The line before, comments skipped: inside an array or a call, after =, => or await, it is not on its own.
          const prev = lines.slice(0, i).reverse().find((l) => l.trim() && !/^\s*\/\//.test(l)) ?? "";
          if (/[[(,=]\s*$|=>\s*$|\b(await|return)\s*$/.test(prev)) return;
          let stmt = "";
          for (let j = i; j < lines.length && !stmt.includes(";"); j++) stmt += lines[j];
          if (/\.(create|update|upsert|delete|createMany|updateMany|deleteMany)\(/.test(stmt)) hits.push(`${rel}:${i + 1}`);
        });
      }
    }
  };
  visit("app");
  assert.deepEqual(hits, []);
});
