import { DEFAULT_ROUTINES, listRoutineItems } from "@/lib/routines";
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

export async function GET() {
  const routines = await listRoutineItems();
  return Response.json({ routines });
}

export async function POST(req: Request) {
  if (!isAuthorized(req)) {
    return new Response("Unauthorized", { status: 401 });
  }

  const body = (await req.json()) as {
    time?: string;
    title?: string;
    body?: string;
    active?: boolean;
    sortOrder?: number;
  };

  if (!body.time || !/^\d{2}:\d{2}$/.test(body.time) || !body.title || !body.body) {
    return Response.json({ ok: false, error: "time, title, body are required." }, { status: 400 });
  }

  const sql = getSql();
  const rows = (await sql`
    insert into routine_items (time, title, body, active, sort_order)
    values (${body.time}::time, ${body.title}, ${body.body}, ${body.active ?? true}, ${body.sortOrder ?? 0})
    returning id, to_char(time, 'HH24:MI') as time, title, body, active, sort_order
  `) as RoutineResponseRow[];

  return Response.json({ ok: true, routine: rows[0] });
}

export async function PUT(req: Request) {
  if (!isAuthorized(req)) {
    return new Response("Unauthorized", { status: 401 });
  }

  const sql = getSql();
  for (const [index, routine] of DEFAULT_ROUTINES.entries()) {
    await sql`
      insert into routine_items (time, title, body, active, sort_order)
      values (${routine.time}::time, ${routine.title}, ${routine.body}, true, ${index})
      on conflict (time) do update set
        title = excluded.title,
        body = excluded.body,
        active = excluded.active,
        sort_order = excluded.sort_order,
        updated_at = now()
    `;
  }

  return Response.json({ ok: true });
}
