create table if not exists routine_checkins (
  id serial primary key,
  user_id integer not null references app_users(id) on delete cascade,
  routine_id integer not null references routine_items(id) on delete cascade,
  completed_on date not null,
  completed_at timestamptz not null default now(),
  unique (user_id, routine_id, completed_on)
);

create index if not exists routine_checkins_user_date_idx on routine_checkins(user_id, completed_on);
create index if not exists routine_checkins_routine_idx on routine_checkins(routine_id);

insert into routine_items (time, title, body, active, sort_order)
values
  ('05:40', '기상!', '물 500ml + 사과식초 1티스푼으로 하루 시작', true, 0),
  ('05:50', '공복 유산소 30분', '빠르게 걷기나 가벼운 조깅으로 지방 연소 모드', true, 1),
  ('07:00', '단백질 30g 아침', '계란 3개 + 그릭요거트 챙기셨나요?', true, 2),
  ('10:00', '간식 분기점', '배고프면 아몬드 10알, 아니면 깔끔하게 패스', true, 3),
  ('12:00', '점심은 채소부터', '채소, 단백질, 밥 순서로 먹으면 혈당이 편해집니다', true, 4),
  ('12:30', '식후 산책 15분', '짧게 걸어서 혈당 스파이크를 눌러주세요', true, 5),
  ('15:00', '오후 간식', '그릭요거트 또는 견과류. 단 음료는 오늘도 패스', true, 6),
  ('17:30', '퇴근 후 근력 운동', '20분만: 스쿼트, 런지, 푸시업', true, 7),
  ('18:30', '가벼운 저녁', '단백질과 채소 위주로, 19:30 전 마무리', true, 8),
  ('21:00', '마무리 루틴', '카페인, 야식, 술 차단 시작', true, 9),
  ('22:30', '취침 준비', '7시간 수면이 다이어트의 절반입니다', true, 10)
on conflict (time) do update set
  title = excluded.title,
  body = excluded.body,
  active = excluded.active,
  sort_order = excluded.sort_order,
  updated_at = now();
