import webpush, { type PushSubscription } from "web-push";
import { getSql } from "@/lib/db";
import { getRoutineAtTime } from "@/lib/routines";

export const runtime = "nodejs";

type StoredSubscription = {
  endpoint: string;
  p256dh: string;
  auth: string;
};

function getKstTime(date = new Date()) {
  const kst = new Date(date.getTime() + 9 * 3600_000);
  return `${String(kst.getUTCHours()).padStart(2, "0")}:${String(kst.getUTCMinutes()).padStart(2, "0")}`;
}

function configureWebPush() {
  if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) {
    throw new Error("VAPID keys are not configured.");
  }

  webpush.setVapidDetails(
    "mailto:you@zettai.co.kr",
    process.env.VAPID_PUBLIC_KEY,
    process.env.VAPID_PRIVATE_KEY,
  );
}

export async function GET(req: Request) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  const now = getKstTime();
  const msg = await getRoutineAtTime(now);
  if (!msg) {
    return Response.json({ skip: now });
  }

  configureWebPush();

  const sql = getSql();
  const subs = (await sql`
    select endpoint, p256dh, auth from push_subscriptions
  `) as StoredSubscription[];

  const payload = JSON.stringify({ title: msg.title, body: msg.body, time: msg.time });
  const results = await Promise.allSettled(
    subs.map((sub) =>
      webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: { p256dh: sub.p256dh, auth: sub.auth },
        } satisfies PushSubscription,
        payload,
      ),
    ),
  );

  await Promise.all(
    results.map(async (result, index) => {
      if (result.status === "rejected" && result.reason?.statusCode === 410) {
        await sql`delete from push_subscriptions where endpoint = ${subs[index].endpoint}`;
      }
    }),
  );

  const failed = results.filter((result) => result.status === "rejected").length;
  return Response.json({ sent: subs.length - failed, failed, time: now });
}
