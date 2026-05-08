create table if not exists users (
  id bigserial primary key,
  telegram_id text not null unique,
  username text,
  created_at timestamptz not null default now()
);

create table if not exists planets (
  id bigserial primary key,
  slug text not null unique,
  name text not null,
  unlock_level int not null default 1,
  travel_cost int not null default 0,
  travel_risk_chance int not null default 0,
  economy_modifiers jsonb not null default '{}'::jsonb
);

create table if not exists characters (
  id bigserial primary key,
  user_id bigint not null unique references users(id) on delete cascade,
  planet_id bigint not null references planets(id),
  name text not null,
  level int not null default 1,
  exp int not null default 0,
  energy int not null default 200,
  max_energy int not null default 200,
  hp int not null default 100,
  max_hp int not null default 100,
  credits int not null default 0,
  premium_currency int not null default 0,
  alignment int not null default 0,
  strength int not null default 1,
  endurance int not null default 1,
  luck int not null default 1,
  agility int not null default 1,
  energy_updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists jobs (
  id bigserial primary key,
  planet_id bigint not null references planets(id) on delete cascade,
  name text not null,
  description text not null default '',
  energy_cost int not null,
  reward_min int not null,
  reward_max int not null,
  exp_reward int not null,
  risk_chance int not null default 0,
  hp_risk_loss int not null default 0,
  alignment_delta int not null default 0
);

create table if not exists items (
  id bigserial primary key,
  planet_id bigint references planets(id) on delete set null,
  name text not null,
  type text not null check (type in ('weapon', 'armor', 'consumable')),
  price int not null,
  stat_bonuses jsonb not null default '{}'::jsonb
);

create table if not exists inventory (
  id bigserial primary key,
  character_id bigint not null references characters(id) on delete cascade,
  item_id bigint not null references items(id),
  quantity int not null default 1,
  is_equipped boolean not null default false,
  equipped_slot text check (equipped_slot in ('weapon', 'armor')),
  created_at timestamptz not null default now()
);

create unique index if not exists inventory_one_equipped_per_slot
  on inventory(character_id, equipped_slot)
  where equipped_slot is not null;

create table if not exists combat_logs (
  id bigserial primary key,
  attacker_id bigint not null references characters(id) on delete cascade,
  defender_id bigint not null references characters(id) on delete cascade,
  winner_id bigint not null references characters(id) on delete cascade,
  stolen_credits int not null default 0,
  battle_log jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists planet_chat_messages (
  id bigserial primary key,
  planet_id bigint not null references planets(id) on delete cascade,
  character_id bigint not null references characters(id) on delete cascade,
  message text not null,
  created_at timestamptz not null default now()
);

create index if not exists jobs_planet_id_idx on jobs(planet_id);
create index if not exists characters_planet_id_idx on characters(planet_id);
create index if not exists combat_logs_character_idx on combat_logs(attacker_id, defender_id);
create index if not exists planet_chat_messages_planet_created_idx
  on planet_chat_messages(planet_id, created_at desc);
