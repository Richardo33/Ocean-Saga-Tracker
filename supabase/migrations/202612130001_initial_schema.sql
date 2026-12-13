create extension if not exists pgcrypto;
grant usage on schema public to anon, authenticated, service_role;

create type public.hero_faction as enum ('agility', 'strength', 'dexterity', 'vitality', 'intelligence', 'psycho');
create type public.hero_rank as enum ('B5', 'B6', 'B7', 'B8', 'B9', 'B10', 'E1', 'E2', 'E3', 'E4', 'E5');
create type public.hero_priority as enum ('core', 'high', 'medium', 'low');
create type public.haki_type as enum ('observation', 'armament', 'overlord');
create type public.stock_transaction_type as enum ('ROLL', 'UPGRADE', 'MANUAL_ADJUSTMENT');
create type public.team_mode as enum ('main', 'corrida');
create type public.team_position as enum ('front', 'back');

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.heroes (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  faction public.hero_faction not null,
  role text check (role is null or length(role) <= 80),
  image_url text check (image_url is null or image_url !~ '^data:'),
  released_at date,
  release_order integer check (release_order is null or release_order >= 0),
  external_reference_url text check (external_reference_url is null or external_reference_url ~ '^https?://'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger heroes_updated_at before update on public.heroes for each row execute function public.set_updated_at();

create table public.account_heroes (
  id uuid primary key default gen_random_uuid(),
  hero_id uuid not null unique references public.heroes(id) on delete cascade,
  owned boolean not null default false,
  rank public.hero_rank,
  level integer check (level is null or level >= 0),
  power bigint check (power is null or power >= 0),
  dupe_stock integer not null default 0 check (dupe_stock >= 0),
  priority public.hero_priority,
  notes text check (notes is null or length(notes) <= 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint account_hero_ownership_state check (
    (owned and rank is not null) or (not owned and rank is null and dupe_stock = 0)
  )
);
create trigger account_heroes_updated_at before update on public.account_heroes for each row execute function public.set_updated_at();

create table public.roll_events (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 160),
  rolled_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create table public.roll_results (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.roll_events(id) on delete cascade,
  hero_id uuid not null references public.heroes(id) on delete restrict,
  quantity integer not null check (quantity > 0),
  unique (event_id, hero_id)
);
create table public.hero_stock_transactions (
  id uuid primary key default gen_random_uuid(),
  hero_id uuid not null references public.heroes(id) on delete restrict,
  type public.stock_transaction_type not null,
  quantity integer not null check (quantity <> 0),
  from_rank public.hero_rank,
  to_rank public.hero_rank,
  roll_event_id uuid references public.roll_events(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint roll_transaction_has_event check (type <> 'ROLL' or roll_event_id is not null),
  constraint upgrade_transaction_decreases_stock check (type <> 'UPGRADE' or quantity < 0),
  constraint roll_transaction_increases_stock check (type <> 'ROLL' or quantity > 0),
  constraint transaction_rank_pair check ((from_rank is null) = (to_rank is null))
);

create table public.hero_haki_selections (
  id uuid primary key default gen_random_uuid(),
  account_hero_id uuid not null references public.account_heroes(id) on delete cascade,
  stage smallint not null check (stage between 1 and 5),
  haki_type public.haki_type not null,
  unique (account_hero_id, stage)
);
create or replace function public.enforce_haki_stage_limit()
returns trigger language plpgsql as $$
declare
  current_rank public.hero_rank;
  maximum_stage smallint;
begin
  select rank into current_rank from public.account_heroes where id = new.account_hero_id;
  maximum_stage := case current_rank
    when 'E1' then 1 when 'E2' then 2 when 'E3' then 3 when 'E4' then 4 when 'E5' then 5
    else 0
  end;
  if new.stage > maximum_stage then
    raise exception 'Haki stage is not available for the current hero rank.' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger hero_haki_stage_limit before insert or update on public.hero_haki_selections
for each row execute function public.enforce_haki_stage_limit();
create table public.hero_equipment (
  id uuid primary key default gen_random_uuid(),
  account_hero_id uuid not null references public.account_heroes(id) on delete cascade,
  slot text not null check (length(trim(slot)) between 1 and 80),
  name text check (name is null or length(name) <= 120),
  rarity text check (rarity is null or length(rarity) <= 80),
  level integer check (level is null or level >= 0),
  enhancement integer check (enhancement is null or enhancement >= 0),
  image_url text check (image_url is null or image_url !~ '^data:'),
  unique (account_hero_id, slot)
);
create table public.hero_artifacts (
  id uuid primary key default gen_random_uuid(),
  account_hero_id uuid not null references public.account_heroes(id) on delete cascade,
  artifact_name text not null check (length(trim(artifact_name)) between 1 and 120),
  level integer check (level is null or level >= 0),
  rank text check (rank is null or length(rank) <= 32),
  image_url text check (image_url is null or image_url !~ '^data:')
);
create table public.hero_stones (
  id uuid primary key default gen_random_uuid(),
  account_hero_id uuid not null references public.account_heroes(id) on delete cascade,
  slot smallint not null check (slot between 1 and 12),
  stone_name text check (stone_name is null or length(stone_name) <= 120),
  type text check (type is null or length(type) <= 80),
  level integer check (level is null or level >= 0),
  rarity text check (rarity is null or length(rarity) <= 80),
  unique (account_hero_id, slot)
);
create table public.hero_exclusive_equipment (
  id uuid primary key default gen_random_uuid(),
  account_hero_id uuid not null unique references public.account_heroes(id) on delete cascade,
  role_level integer check (role_level is null or role_level >= 0),
  rank_group_level integer check (rank_group_level is null or rank_group_level >= 0),
  notes text check (notes is null or length(notes) <= 2000)
);

create table public.devil_fruits (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) between 1 and 120),
  rarity text not null check (length(trim(rarity)) between 1 and 40),
  level integer check (level is null or level >= 0),
  star smallint check (star is null or star >= 0),
  image_url text check (image_url is null or image_url !~ '^data:'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger devil_fruits_updated_at before update on public.devil_fruits for each row execute function public.set_updated_at();
create table public.devil_fruit_hero_slots (
  id uuid primary key default gen_random_uuid(),
  account_hero_id uuid not null unique references public.account_heroes(id) on delete cascade,
  slot smallint not null check (slot between 1 and 6),
  unique (slot)
);

create table public.pets (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 120),
  rarity text check (rarity is null or length(rarity) <= 80),
  level integer check (level is null or level >= 0),
  rank text check (rank is null or length(rank) <= 32),
  image_url text check (image_url is null or image_url !~ '^data:'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger pets_updated_at before update on public.pets for each row execute function public.set_updated_at();
create table public.ships (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) between 1 and 120),
  level integer check (level is null or level >= 0),
  rank text check (rank is null or length(rank) <= 32),
  image_url text check (image_url is null or image_url !~ '^data:'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger ships_updated_at before update on public.ships for each row execute function public.set_updated_at();

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 120),
  mode public.team_mode not null,
  ship_id uuid references public.ships(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (mode, name)
);
create trigger teams_updated_at before update on public.teams for each row execute function public.set_updated_at();
create table public.team_members (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  account_hero_id uuid not null references public.account_heroes(id) on delete cascade,
  position public.team_position not null,
  slot smallint not null check (slot between 1 and 6),
  unique (team_id, slot),
  unique (team_id, account_hero_id)
);

-- Enable read-only access for the public app. Mutations use a server-only service-role client
-- after server-side admin-session validation in future mutation actions.
do $$ declare table_name text;
begin
  foreach table_name in array array[
    'heroes', 'account_heroes', 'roll_events', 'roll_results', 'hero_stock_transactions',
    'hero_haki_selections', 'hero_equipment', 'hero_artifacts', 'hero_stones',
    'hero_exclusive_equipment', 'devil_fruits', 'devil_fruit_hero_slots', 'pets', 'ships',
    'teams', 'team_members'
  ] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('grant select on table public.%I to anon, authenticated', table_name);
    execute format('grant all on table public.%I to service_role', table_name);
    execute format('create policy "Public read %1$s" on public.%1$I for select to anon, authenticated using (true)', table_name);
    execute format('revoke insert, update, delete, truncate, references, trigger on table public.%I from anon, authenticated', table_name);
  end loop;
end $$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ocean-saga', 'ocean-saga', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
create policy "Public read ocean saga images" on storage.objects for select to anon, authenticated using (bucket_id = 'ocean-saga');
grant select on table storage.objects to anon, authenticated;
grant all on table storage.objects to service_role;
revoke insert, update, delete on table storage.objects from anon, authenticated;

