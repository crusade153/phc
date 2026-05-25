import { getSql } from "@/lib/db";
import { getKstDateParts, isValidDate } from "@/lib/dates";

export type TodayCheckinState = {
  date: string;
  checkedRoutineIds: number[];
  completed: number;
  total: number;
  score: number;
  finalized: boolean;
};

export type DashboardPoint = {
  label: string;
  completed: number;
  total: number;
  score: number;
  finalized: boolean;
};

type CountRow = {
  count: number;
};

type CheckinRow = {
  routine_id: number;
};

type DashboardRow = {
  label: string;
  completed: number;
};

function score(completed: number, total: number) {
  return total > 0 ? Math.round((completed / total) * 100) : 0;
}

export async function getTodayCheckins(userId: number, date = getKstDateParts().date): Promise<TodayCheckinState> {
  if (!isValidDate(date)) {
    throw new Error("Invalid date.");
  }

  const sql = getSql();
  const [totalRows, checkinRows, lastRoutineRows] = await Promise.all([
    sql`select count(*)::int as count from routine_items where active = true`,
    sql`
      select routine_id
      from routine_checkins
      where user_id = ${userId} and completed_on = ${date}::date
      order by routine_id asc
    `,
    sql`
      select to_char(max(time), 'HH24:MI') as time
      from routine_items
      where active = true
    `,
  ]);

  const typedTotalRows = totalRows as CountRow[];
  const typedCheckinRows = checkinRows as CheckinRow[];
  const typedLastRoutineRows = lastRoutineRows as { time: string | null }[];
  const total = typedTotalRows[0]?.count ?? 0;
  const completed = typedCheckinRows.length;
  const now = getKstDateParts();
  const lastTime = typedLastRoutineRows[0]?.time;

  return {
    date,
    checkedRoutineIds: typedCheckinRows.map((row) => row.routine_id),
    completed,
    total,
    score: score(completed, total),
    finalized: date < now.date || Boolean(lastTime && date === now.date && now.time > lastTime),
  };
}

export async function setRoutineCheckin(userId: number, routineId: number, completed: boolean, date = getKstDateParts().date) {
  if (!isValidDate(date)) {
    throw new Error("Invalid date.");
  }

  const sql = getSql();
  if (completed) {
    await sql`
      insert into routine_checkins (user_id, routine_id, completed_on)
      values (${userId}, ${routineId}, ${date}::date)
      on conflict (user_id, routine_id, completed_on) do nothing
    `;
  } else {
    await sql`
      delete from routine_checkins
      where user_id = ${userId} and routine_id = ${routineId} and completed_on = ${date}::date
    `;
  }

  return getTodayCheckins(userId, date);
}

export async function getDashboard(userId: number, range: "daily" | "weekly" | "monthly") {
  const sql = getSql();
  const totalRows = (await sql`select count(*)::int as count from routine_items where active = true`) as CountRow[];
  const total = totalRows[0]?.count ?? 0;

  if (range === "daily") {
    const rows = (await sql`
      with days as (
        select generate_series(
          ((now() at time zone 'Asia/Seoul')::date - interval '13 days')::date,
          (now() at time zone 'Asia/Seoul')::date,
          interval '1 day'
        )::date as day
      )
      select to_char(days.day, 'MM-DD') as label, count(routine_checkins.id)::int as completed
      from days
      left join routine_checkins
        on routine_checkins.completed_on = days.day
       and routine_checkins.user_id = ${userId}
      group by days.day
      order by days.day asc
    `) as DashboardRow[];

    const today = getKstDateParts().date.slice(5);
    return rows.map((row) => ({
      label: row.label,
      completed: row.completed,
      total,
      score: score(row.completed, total),
      finalized: row.label !== today,
    }));
  }

  if (range === "weekly") {
    const rows = (await sql`
      with weeks as (
        select generate_series(
          date_trunc('week', (now() at time zone 'Asia/Seoul')::date)::date - interval '7 weeks',
          date_trunc('week', (now() at time zone 'Asia/Seoul')::date)::date,
          interval '1 week'
        )::date as week_start
      )
      select to_char(weeks.week_start, 'MM-DD') as label, count(routine_checkins.id)::int as completed
      from weeks
      left join routine_checkins
        on routine_checkins.completed_on >= weeks.week_start
       and routine_checkins.completed_on < weeks.week_start + interval '7 days'
       and routine_checkins.user_id = ${userId}
      group by weeks.week_start
      order by weeks.week_start asc
    `) as DashboardRow[];

    return rows.map((row) => ({
      label: row.label,
      completed: row.completed,
      total: total * 7,
      score: score(row.completed, total * 7),
      finalized: true,
    }));
  }

  const rows = (await sql`
    with months as (
      select generate_series(
        date_trunc('month', (now() at time zone 'Asia/Seoul')::date)::date - interval '5 months',
        date_trunc('month', (now() at time zone 'Asia/Seoul')::date)::date,
        interval '1 month'
      )::date as month_start
    )
    select to_char(months.month_start, 'YYYY-MM') as label, count(routine_checkins.id)::int as completed
    from months
    left join routine_checkins
      on routine_checkins.completed_on >= months.month_start
     and routine_checkins.completed_on < months.month_start + interval '1 month'
     and routine_checkins.user_id = ${userId}
    group by months.month_start
    order by months.month_start asc
  `) as DashboardRow[];

  return rows.map((row) => {
    const daysInMonth = new Date(Number(row.label.slice(0, 4)), Number(row.label.slice(5, 7)), 0).getDate();
    return {
      label: row.label,
      completed: row.completed,
      total: total * daysInMonth,
      score: score(row.completed, total * daysInMonth),
      finalized: true,
    };
  });
}
