create table if not exists app_users (
  id serial primary key,
  username text unique not null,
  password_hash text not null,
  display_name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists user_sessions (
  id serial primary key,
  user_id integer not null references app_users(id) on delete cascade,
  token_hash text unique not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists user_sessions_token_hash_idx on user_sessions(token_hash);
create index if not exists user_sessions_expires_at_idx on user_sessions(expires_at);

create table if not exists push_subscriptions (
  id serial primary key,
  endpoint text unique not null,
  p256dh text not null,
  auth text not null,
  created_at timestamptz default now()
);

alter table push_subscriptions
  add column if not exists user_id integer references app_users(id) on delete cascade;
