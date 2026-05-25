import { getSql } from "@/lib/db";

export type RoutineItem = {
  id: number;
  time: string;
  title: string;
  body: string;
  active: boolean;
  sortOrder: number;
};

type RoutineRow = {
  id: number;
  time: string;
  title: string;
  body: string;
  active: boolean;
  sort_order: number;
};

export const DEFAULT_ROUTINES = [
  { time: "05:40", title: "기상!", body: "물 500ml + 사과식초 1티스푼으로 하루 시작" },
  { time: "05:50", title: "공복 유산소 30분", body: "빠르게 걷기나 가벼운 조깅으로 지방 연소 모드" },
  { time: "07:00", title: "단백질 30g 아침", body: "계란 3개 + 그릭요거트 챙기셨나요?" },
  { time: "10:00", title: "간식 분기점", body: "배고프면 아몬드 10알, 아니면 깔끔하게 패스" },
  { time: "12:00", title: "점심은 채소부터", body: "채소, 단백질, 밥 순서로 먹으면 혈당이 편해집니다" },
  { time: "12:30", title: "식후 산책 15분", body: "짧게 걸어서 혈당 스파이크를 눌러주세요" },
  { time: "15:00", title: "오후 간식", body: "그릭요거트 또는 견과류. 단 음료는 오늘도 패스" },
  { time: "17:30", title: "퇴근 후 근력 운동", body: "20분만: 스쿼트, 런지, 푸시업" },
  { time: "18:30", title: "가벼운 저녁", body: "단백질과 채소 위주로, 19:30 전 마무리" },
  { time: "21:00", title: "마무리 루틴", body: "카페인, 야식, 술 차단 시작" },
  { time: "22:30", title: "취침 준비", body: "7시간 수면이 다이어트의 절반입니다" },
] as const;

export function toRoutineItem(row: RoutineRow): RoutineItem {
  return {
    id: row.id,
    time: row.time.slice(0, 5),
    title: row.title,
    body: row.body,
    active: row.active,
    sortOrder: row.sort_order,
  };
}

export async function listRoutineItems() {
  const sql = getSql();
  const rows = (await sql`
    select id, to_char(time, 'HH24:MI') as time, title, body, active, sort_order
    from routine_items
    where active = true
    order by time asc, sort_order asc, id asc
  `) as RoutineRow[];

  return rows.map(toRoutineItem);
}

export async function getRoutineAtTime(time: string) {
  const sql = getSql();
  const rows = (await sql`
    select id, to_char(time, 'HH24:MI') as time, title, body, active, sort_order
    from routine_items
    where active = true and time = ${time}::time
    order by sort_order asc, id asc
    limit 1
  `) as RoutineRow[];

  return rows[0] ? toRoutineItem(rows[0]) : null;
}
