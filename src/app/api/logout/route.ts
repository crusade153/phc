import { NextResponse } from "next/server";
import { deleteCurrentSession, getClearedSessionCookieOptions } from "@/lib/auth";

export async function POST() {
  await deleteCurrentSession();

  const response = NextResponse.json({ ok: true });
  response.cookies.set(getClearedSessionCookieOptions());

  return response;
}
