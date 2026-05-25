import { getCurrentUser } from "@/lib/auth";
import { getSql } from "@/lib/db";

type PushSubscriptionPayload = {
  endpoint?: string;
  keys?: {
    p256dh?: string;
    auth?: string;
  };
};

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const sub = (await req.json()) as PushSubscriptionPayload;

  if (!sub.endpoint || !sub.keys?.p256dh || !sub.keys.auth) {
    return Response.json({ ok: false, error: "Invalid subscription." }, { status: 400 });
  }

  const sql = getSql();
  await sql`
    insert into push_subscriptions (endpoint, p256dh, auth, user_id)
    values (${sub.endpoint}, ${sub.keys.p256dh}, ${sub.keys.auth}, ${user.id})
    on conflict (endpoint) do update set
      p256dh = excluded.p256dh,
      auth = excluded.auth,
      user_id = excluded.user_id
  `;

  return Response.json({ ok: true });
}
