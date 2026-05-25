import { randomBytes, pbkdf2Sync, timingSafeEqual, createHash } from "node:crypto";
import { cookies } from "next/headers";
import { getSql } from "@/lib/db";

const SESSION_COOKIE = "phc_session";
const SESSION_DAYS = 365;

export type AppUser = {
  id: number;
  username: string;
  displayName: string;
};

type UserRow = {
  id: number;
  username: string;
  display_name: string;
  password_hash: string;
};

type SessionUserRow = {
  id: number;
  username: string;
  display_name: string;
};

export function hashPassword(password: string, salt = randomBytes(16).toString("hex")) {
  const iterations = 210_000;
  const key = pbkdf2Sync(password, salt, iterations, 32, "sha256").toString("hex");
  return `pbkdf2_sha256$${iterations}$${salt}$${key}`;
}

export function verifyPassword(password: string, storedHash: string) {
  const [algorithm, iterationsText, salt, expectedKey] = storedHash.split("$");
  if (algorithm !== "pbkdf2_sha256" || !iterationsText || !salt || !expectedKey) {
    return false;
  }

  const iterations = Number(iterationsText);
  const actual = pbkdf2Sync(password, salt, iterations, 32, "sha256");
  const expected = Buffer.from(expectedKey, "hex");

  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function getUserByCredentials(username: string, password: string) {
  const sql = getSql();
  const rows = (await sql`
    select id, username, display_name, password_hash
    from app_users
    where username = ${username}
    limit 1
  `) as UserRow[];

  const user = rows[0];
  if (!user || !verifyPassword(password, user.password_hash)) {
    return null;
  }

  return {
    id: user.id,
    username: user.username,
    displayName: user.display_name,
  } satisfies AppUser;
}

export async function createSession(userId: number) {
  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  const sql = getSql();

  await sql`
    insert into user_sessions (user_id, token_hash, expires_at)
    values (${userId}, ${tokenHash}, ${expiresAt.toISOString()})
  `;

  return { token, expiresAt };
}

export async function getCurrentUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) {
    return null;
  }

  const sql = getSql();
  const rows = (await sql`
    select app_users.id, app_users.username, app_users.display_name
    from user_sessions
    join app_users on app_users.id = user_sessions.user_id
    where user_sessions.token_hash = ${hashToken(token)}
      and user_sessions.expires_at > now()
    limit 1
  `) as SessionUserRow[];

  const user = rows[0];
  if (!user) {
    return null;
  }

  return {
    id: user.id,
    username: user.username,
    displayName: user.display_name,
  } satisfies AppUser;
}

export async function deleteCurrentSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) {
    return;
  }

  const sql = getSql();
  await sql`delete from user_sessions where token_hash = ${hashToken(token)}`;
}

export function getSessionCookieOptions(expires: Date) {
  return {
    name: SESSION_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires,
  };
}

export function getClearedSessionCookieOptions() {
  return {
    name: SESSION_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  };
}
