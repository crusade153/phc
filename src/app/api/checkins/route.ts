import { getCurrentUser } from "@/lib/auth";
import { getTodayCheckins, setRoutineCheckin } from "@/lib/checkins";
import { getKstDateParts, isValidDate } from "@/lib/dates";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const url = new URL(req.url);
  const date = url.searchParams.get("date") ?? getKstDateParts().date;
  if (!isValidDate(date)) {
    return Response.json({ ok: false, error: "Invalid date." }, { status: 400 });
  }

  const checkins = await getTodayCheckins(user.id, date);
  return Response.json({ ok: true, checkins });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const body = (await req.json()) as {
    routineId?: number;
    completed?: boolean;
    date?: string;
  };

  if (!Number.isInteger(body.routineId) || typeof body.completed !== "boolean") {
    return Response.json({ ok: false, error: "routineId and completed are required." }, { status: 400 });
  }

  const routineId = body.routineId;
  if (!routineId) {
    return Response.json({ ok: false, error: "routineId is required." }, { status: 400 });
  }

  const date = body.date ?? getKstDateParts().date;
  const checkins = await setRoutineCheckin(user.id, routineId, body.completed, date);
  return Response.json({ ok: true, checkins });
}
