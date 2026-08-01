import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

const dbPath = join(process.cwd(), "data", "app.db");
const migrationPath = join(process.cwd(), "prisma", "migrations", "202608011_init", "migration.sql");

mkdirSync(dirname(dbPath), { recursive: true });

const db = new DatabaseSync(dbPath);
const existing = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'Proposal'").get();

if (existing) {
  console.log("SQLite schema already exists at data/app.db");
  db.close();
  process.exit(0);
}

const sql = readFileSync(migrationPath, "utf8");
db.exec(sql);
console.log("Applied SQLite schema to data/app.db");
db.close();
