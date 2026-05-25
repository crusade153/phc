import { readFileSync } from "node:fs";
import { randomBytes, pbkdf2Sync } from "node:crypto";
import { neon } from "@neondatabase/serverless";

const [username, password, displayName = username] = process.argv.slice(2);

if (!username || !password) {
  console.error("Usage: node scripts/seed-personal-auth.mjs <username> <password> [displayName]");
  process.exit(1);
}

for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  if (!line || line.startsWith("#")) continue;
  const index = line.indexOf("=");
  if (index > 0) {
    process.env[line.slice(0, index)] = line.slice(index + 1);
  }
}

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not configured.");
  process.exit(1);
}

function hashPassword(value) {
  const salt = randomBytes(16).toString("hex");
  const iterations = 210_000;
  const key = pbkdf2Sync(value, salt, iterations, 32, "sha256").toString("hex");
  return `pbkdf2_sha256$${iterations}$${salt}$${key}`;
}

const sql = neon(process.env.DATABASE_URL);
const migration = readFileSync("migrations/002_personal_auth.sql", "utf8");
const statements = migration
  .split(";")
  .map((statement) => statement.trim())
  .filter(Boolean);

for (const statement of statements) {
  await sql.query(statement);
}

const passwordHash = hashPassword(password);
await sql`
  insert into app_users (username, password_hash, display_name)
  values (${username}, ${passwordHash}, ${displayName})
  on conflict (username) do update set
    password_hash = excluded.password_hash,
    display_name = excluded.display_name,
    updated_at = now()
`;

const rows = await sql`
  select username, display_name from app_users where username = ${username}
`;

console.log(JSON.stringify(rows[0]));
