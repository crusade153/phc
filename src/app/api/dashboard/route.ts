import { getCurrentUser } from "@/lib/auth";
import { getDashboard } from "@/lib/checkins";

const ranges = ["daily", "weekly", "monthly"] as const;

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const url = new URL(req.url);
  const range = url.searchParams.get("range") ?? "daily";
  if (!ranges.includes(range as (typeof ranges)[number])) {
    return Response.json({ ok: false, error: "Invalid range." }, { status: 400 });
  }

  const points = await getDashboard(user.id, range as (typeof ranges)[number]);
  return Response.json({ ok: true, range, points });
}
