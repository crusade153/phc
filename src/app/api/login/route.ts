import { NextResponse } from "next/server";
import { createSession, getSessionCookieOptions, getUserByCredentials } from "@/lib/auth";

export async function POST(req: Request) {
  const body = (await req.json()) as {
    username?: string;
    password?: string;
  };

  if (!body.username || !body.password) {
    return Response.json({ ok: false, error: "아이디와 비밀번호를 입력해 주세요." }, { status: 400 });
  }

  const user = await getUserByCredentials(body.username, body.password);
  if (!user) {
    return Response.json({ ok: false, error: "아이디 또는 비밀번호가 맞지 않습니다." }, { status: 401 });
  }

  const { token, expiresAt } = await createSession(user.id);
  const response = NextResponse.json({ ok: true });
  response.cookies.set({ ...getSessionCookieOptions(expiresAt), value: token });

  return response;
}
