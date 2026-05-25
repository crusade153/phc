import { getSql } from "@/lib/db";

type RoutineResponseRow = {
  id: number;
  time: string;
  title: string;
  body: string;
  active: boolean;
  sort_order: number;
};

function isAuthorized(req: Request) {
  return req.headers.get("authorization") === `Bearer ${process.env.CRON_SECRET}`;
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isAuthorized(req)) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { id } = await params;
  const routineId = Number(id);
  const body = (await req.json()) as {
    time?: string;
    title?: string;
    body?: string;
    active?: boolean;
    sortOrder?: number;
  };

  if (!Number.isInteger(routineId) || routineId < 1) {
    return Response.json({ ok: false, error: "Invalid routine id." }, { status: 400 });
  }

  if (body.time && !/^\d{2}:\d{2}$/.test(body.time)) {
    return Response.json({ ok: false, error: "time must be HH:MM." }, { status: 400 });
  }

  const sql = getSql();
  const rows = (await sql`
    update routine_items
    set
      time = coalesce(${body.time ?? null}::time, time),
      title = coalesce(${body.title ?? null}, title),
      body = coalesce(${body.body ?? null}, body),
      active = coalesce(${body.active ?? null}, active),
      sort_order = coalesce(${body.sortOrder ?? null}, sort_order),
      updated_at = now()
    where id = ${routineId}
    returning id, to_char(time, 'HH24:MI') as time, title, body, active, sort_order
  `) as RoutineResponseRow[];

  if (!rows[0]) {
    return Response.json({ ok: false, error: "Routine not found." }, { status: 404 });
  }

  return Response.json({ ok: true, routine: rows[0] });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isAuthorized(req)) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { id } = await params;
  const routineId = Number(id);
  if (!Number.isInteger(routineId) || routineId < 1) {
    return Response.json({ ok: false, error: "Invalid routine id." }, { status: 400 });
  }

  const sql = getSql();
  await sql`delete from routine_items where id = ${routineId}`;

  return Response.json({ ok: true });
}
