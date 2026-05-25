"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { DashboardPoint, TodayCheckinState } from "@/lib/checkins";
import type { RoutineItem } from "@/lib/routines";

type SubscriptionState = "checking" | "unsupported" | "idle" | "subscribed" | "error";
type Tab = "today" | "dashboard";
type Range = "daily" | "weekly" | "monthly";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }

  return outputArray;
}

export function RoutineClient({
  routines,
  displayName,
  initialCheckins,
  initialDashboard,
}: {
  routines: RoutineItem[];
  displayName: string;
  initialCheckins: TodayCheckinState;
  initialDashboard: DashboardPoint[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("today");
  const [range, setRange] = useState<Range>("daily");
  const [dashboard, setDashboard] = useState(initialDashboard);
  const [checkins, setCheckins] = useState(initialCheckins);
  const [savingRoutineId, setSavingRoutineId] = useState<number | null>(null);
  const [state, setState] = useState<SubscriptionState>("checking");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("아이폰에서는 홈 화면에 추가한 뒤 앱처럼 열면 알림이 가장 안정적으로 동작합니다.");

  const checkedIds = useMemo(() => new Set(checkins.checkedRoutineIds), [checkins.checkedRoutineIds]);
  const maxDashboardScore = Math.max(100, ...dashboard.map((point) => point.score));
  const nextRoutine = useMemo(() => {
    const formatter = new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "Asia/Seoul",
    });
    const now = formatter.format(new Date());
    return routines.find((item) => item.time >= now) ?? routines[0] ?? null;
  }, [routines]);

  useEffect(() => {
    async function setupServiceWorker() {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        setState("unsupported");
        setMessage("이 브라우저는 PWA 푸시 알림을 지원하지 않습니다.");
        return;
      }

      try {
        const registration = await navigator.serviceWorker.register("/sw.js");
        const existing = await registration.pushManager.getSubscription();
        setState(existing ? "subscribed" : "idle");
        if (existing) {
          setMessage("이 기기에서는 이미 알림이 켜져 있습니다.");
        }
      } catch {
        setState("error");
        setMessage("서비스워커 등록에 실패했습니다. 앱을 새로고침한 뒤 다시 시도해 주세요.");
      }
    }

    setupServiceWorker();
  }, []);

  async function refreshDashboard(nextRange = range) {
    const response = await fetch(`/api/dashboard?range=${nextRange}`);
    if (!response.ok) return;
    const data = (await response.json()) as { points: DashboardPoint[] };
    setDashboard(data.points);
  }

  async function toggleRoutine(routineId: number) {
    const completed = !checkedIds.has(routineId);
    setSavingRoutineId(routineId);

    try {
      const response = await fetch("/api/checkins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ routineId, completed, date: checkins.date }),
      });

      if (!response.ok) return;
      const data = (await response.json()) as { checkins: TodayCheckinState };
      setCheckins(data.checkins);
      await refreshDashboard();
    } finally {
      setSavingRoutineId(null);
    }
  }

  async function changeRange(nextRange: Range) {
    setRange(nextRange);
    const response = await fetch(`/api/dashboard?range=${nextRange}`);
    if (!response.ok) return;
    const data = (await response.json()) as { points: DashboardPoint[] };
    setDashboard(data.points);
  }

  async function subscribe() {
    setBusy(true);
    setMessage("알림 권한을 요청하는 중입니다...");

    try {
      const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!publicKey) {
        throw new Error("NEXT_PUBLIC_VAPID_PUBLIC_KEY가 설정되지 않았습니다.");
      }

      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setMessage("루틴 알림을 받으려면 알림 권한이 필요합니다.");
        setState("idle");
        return;
      }

      const registration = await navigator.serviceWorker.ready;
      const subscription =
        (await registration.pushManager.getSubscription()) ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        }));

      const response = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subscription),
      });

      if (!response.ok) {
        throw new Error("알림 구독 저장에 실패했습니다.");
      }

      setState("subscribed");
      setMessage("알림이 켜졌습니다. 다음 루틴 시간에 맞춰 푸시가 도착합니다.");
    } catch (error) {
      setState("error");
      setMessage(error instanceof Error ? error.message : "알림을 켜지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await fetch("/api/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  const disabled = busy || state === "checking" || state === "unsupported" || state === "subscribed";

  return (
    <main className="min-h-screen bg-background text-foreground">
      <section className="mx-auto flex min-h-screen w-full max-w-3xl flex-col px-5 py-6 sm:px-8 sm:py-10">
        <header className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-emerald-700">KIMARI</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-normal text-zinc-950 sm:text-4xl">헬스 루틴</h1>
            <p className="mt-2 text-sm text-zinc-600">{displayName}님 전용 루틴입니다.</p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <div className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-right shadow-sm">
              <div className="text-sm font-medium text-zinc-500">오늘 점수</div>
              <div className="font-mono text-lg font-semibold text-zinc-950">{checkins.score}점</div>
            </div>
            <button type="button" onClick={logout} className="text-sm font-medium text-zinc-500 hover:text-zinc-950">
              로그아웃
            </button>
          </div>
        </header>

        <div className="mt-6 grid grid-cols-2 gap-2 rounded-lg bg-zinc-200 p-1">
          <button
            type="button"
            onClick={() => setTab("today")}
            className={`h-10 rounded-md text-sm font-semibold transition ${tab === "today" ? "bg-white text-zinc-950 shadow-sm" : "text-zinc-600"}`}
          >
            오늘 루틴
          </button>
          <button
            type="button"
            onClick={() => setTab("dashboard")}
            className={`h-10 rounded-md text-sm font-semibold transition ${tab === "dashboard" ? "bg-white text-zinc-950 shadow-sm" : "text-zinc-600"}`}
          >
            점수 대시보드
          </button>
        </div>

        {tab === "today" ? (
          <>
            <div className="mt-6 rounded-lg border border-zinc-200 bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-zinc-500">곧 챙길 루틴</p>
                  <h2 className="mt-1 text-xl font-semibold text-zinc-950">{nextRoutine?.title ?? "등록된 루틴이 없습니다"}</h2>
                  <p className="mt-1 text-sm leading-6 text-zinc-600">
                    {nextRoutine?.body ?? "Neon DB의 routine_items 테이블에 루틴을 추가해 주세요."}
                  </p>
                </div>
                <span className="rounded-md bg-emerald-50 px-2.5 py-1 font-mono text-sm font-medium text-emerald-800">
                  {nextRoutine?.time ?? "KST"}
                </span>
              </div>

              <div className="mt-4 rounded-md bg-zinc-50 p-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-zinc-600">
                    {checkins.completed}/{checkins.total} 완료
                  </span>
                  <span className="font-mono font-semibold text-zinc-950">{checkins.score}점</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-200">
                  <div className="h-full rounded-full bg-emerald-600" style={{ width: `${checkins.score}%` }} />
                </div>
                <p className="mt-2 text-xs text-zinc-500">
                  {checkins.finalized ? "오늘 마지막 알림 시간이 지나 점수가 확정되었습니다." : "마지막 알림 시간이 지나면 오늘 점수로 확정됩니다."}
                </p>
              </div>

              <button
                type="button"
                onClick={subscribe}
                disabled={disabled}
                className="mt-5 flex h-12 w-full items-center justify-center rounded-md bg-zinc-950 px-4 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-300 disabled:text-zinc-600"
              >
                {busy && "알림 켜는 중..."}
                {!busy && state === "subscribed" && "알림 구독 완료"}
                {!busy && state === "checking" && "기기 확인 중..."}
                {!busy && state === "unsupported" && "푸시 미지원"}
                {!busy && state !== "subscribed" && state !== "checking" && state !== "unsupported" && "알림 켜기"}
              </button>

              <p className="mt-3 text-sm leading-6 text-zinc-600">{message}</p>
            </div>

            <ol className="mt-6 grid gap-2 pb-8">
              {routines.map((item) => {
                const checked = checkedIds.has(item.id);
                return (
                  <li key={item.id} className="grid grid-cols-[44px_64px_1fr] gap-3 rounded-md border border-zinc-200 bg-white p-3">
                    <button
                      type="button"
                      onClick={() => toggleRoutine(item.id)}
                      disabled={savingRoutineId === item.id}
                      aria-label={`${item.title} 완료 체크`}
                      className={`mt-0.5 flex size-7 items-center justify-center rounded-md border text-sm font-bold transition ${
                        checked ? "border-emerald-600 bg-emerald-600 text-white" : "border-zinc-300 bg-white text-transparent"
                      }`}
                    >
                      ✓
                    </button>
                    <time className="font-mono text-sm font-semibold text-zinc-950">{item.time}</time>
                    <div>
                      <div className={`text-sm font-semibold ${checked ? "text-zinc-500 line-through" : "text-zinc-950"}`}>{item.title}</div>
                      <div className="mt-1 text-sm leading-5 text-zinc-600">{item.body}</div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </>
        ) : (
          <section className="mt-6 rounded-lg border border-zinc-200 bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold text-zinc-950">실행력 점수 추세</h2>
                <p className="mt-1 text-sm leading-6 text-zinc-600">완료 항목 수를 전체 루틴 수로 나눠 100점 만점으로 환산합니다.</p>
              </div>
              <div className="rounded-md bg-emerald-50 px-2.5 py-1 font-mono text-sm font-medium text-emerald-800">
                {dashboard.at(-1)?.score ?? 0}점
              </div>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2 rounded-lg bg-zinc-100 p-1">
              {[
                ["daily", "일별"],
                ["weekly", "주간"],
                ["monthly", "월간"],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => changeRange(value as Range)}
                  className={`h-9 rounded-md text-sm font-semibold transition ${range === value ? "bg-white text-zinc-950 shadow-sm" : "text-zinc-600"}`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="mt-6 flex h-48 items-end gap-2 border-b border-zinc-200 pb-2">
              {dashboard.map((point) => (
                <div key={point.label} className="flex min-w-0 flex-1 flex-col items-center gap-2">
                  <div className="font-mono text-xs font-semibold text-zinc-700">{point.score}</div>
                  <div className="flex h-32 w-full items-end rounded-sm bg-zinc-100">
                    <div
                      className="w-full rounded-sm bg-emerald-600 transition-all"
                      style={{ height: `${Math.max(4, (point.score / maxDashboardScore) * 100)}%` }}
                    />
                  </div>
                  <div className="w-full truncate text-center font-mono text-[11px] text-zinc-500">{point.label}</div>
                </div>
              ))}
            </div>

            <div className="mt-5 grid gap-2">
              {dashboard
                .slice()
                .reverse()
                .map((point) => (
                  <div key={point.label} className="flex items-center justify-between rounded-md bg-zinc-50 px-3 py-2 text-sm">
                    <span className="font-mono text-zinc-600">{point.label}</span>
                    <span className="text-zinc-700">
                      {point.completed}/{point.total} 완료
                    </span>
                    <span className="font-mono font-semibold text-zinc-950">{point.score}점</span>
                  </div>
                ))}
            </div>
          </section>
        )}
      </section>
    </main>
  );
}
