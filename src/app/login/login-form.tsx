"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export function LoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      const data = (await response.json()) as { ok: boolean; error?: string };
      if (!response.ok || !data.ok) {
        setError(data.error ?? "로그인에 실패했습니다.");
        return;
      }

      router.replace("/");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-background px-5 py-8 text-foreground">
      <section className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-md flex-col justify-center">
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-emerald-700">KIMARI</p>
        <h1 className="mt-3 text-3xl font-semibold text-zinc-950">헬스 루틴 로그인</h1>
        <p className="mt-2 text-sm leading-6 text-zinc-600">덕사마 개인 루틴 앱입니다.</p>

        <form onSubmit={submit} className="mt-8 rounded-lg border border-zinc-200 bg-white p-4 shadow-sm">
          <label className="block text-sm font-semibold text-zinc-800" htmlFor="username">
            아이디
          </label>
          <input
            id="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            autoComplete="username"
            className="mt-2 h-11 w-full rounded-md border border-zinc-300 px-3 text-base outline-none transition focus:border-zinc-950"
          />

          <label className="mt-5 block text-sm font-semibold text-zinc-800" htmlFor="password">
            비밀번호
          </label>
          <input
            id="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            type="password"
            autoComplete="current-password"
            className="mt-2 h-11 w-full rounded-md border border-zinc-300 px-3 text-base outline-none transition focus:border-zinc-950"
          />

          <button
            type="submit"
            disabled={busy}
            className="mt-6 flex h-12 w-full items-center justify-center rounded-md bg-zinc-950 px-4 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-300 disabled:text-zinc-600"
          >
            {busy ? "로그인 중..." : "로그인"}
          </button>

          {error && <p className="mt-3 text-sm leading-6 text-red-600">{error}</p>}
        </form>
      </section>
    </main>
  );
}
