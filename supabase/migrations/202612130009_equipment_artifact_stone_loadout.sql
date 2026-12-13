-- Refactor Phase 5 item attachments into one owned-hero loadout row.
-- Legacy attachment tables remain untouched; old rows are archived before the new editor is used.
create type public.hero_equipment_slot as enum ('head', 'armor', 'pants', 'shoes');
create type public.hero_role_class as enum ('SLASHER', 'SHOOTER', 'FIGHTER', 'SUPPORT', 'CAPTAIN');

create table public.equipment_catalog (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 120),
  slot public.hero_equipment_slot not null,
  variant text not null check (length(trim(variant)) between 1 and 40),
  role_restriction public.hero_role_class,
  rarity text not null default 'RED' check (rarity = 'RED'),
  star_level smallint not null default 6 check (star_level = 6),
  stats jsonb,
  bonus_effect jsonb,
  source_url text,
  data_verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Partial indexes avoid casting enum values to text (enum output functions are not IMMUTABLE).
create unique index equipment_catalog_universal_variant_unique on public.equipment_catalog
  (name, slot, variant) where role_restriction is null;
create unique index equipment_catalog_role_variant_unique on public.equipment_catalog
  (name, slot, variant, role_restriction) where role_restriction is not null;
create trigger equipment_catalog_updated_at before update on public.equipment_catalog for each row execute function public.set_updated_at();

create table public.artifact_catalog (
  id uuid primary key default gen_random_uuid(),
  source_id integer not null unique check (source_id > 0),
  name text not null check (length(trim(name)) between 1 and 160),
  quality smallint not null check (quality = 6),
  faction_bonus_condition public.hero_faction,
  role_bonus_condition public.hero_role_class,
  effects_by_star jsonb not null default '[]'::jsonb check (jsonb_typeof(effects_by_star) = 'array'),
  source_status text not null check (source_status in ('Released in APK data', 'Unreleased in APK data')),
  source_url text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index artifact_catalog_name_search on public.artifact_catalog using gin (to_tsvector('simple', name));
create trigger artifact_catalog_updated_at before update on public.artifact_catalog for each row execute function public.set_updated_at();

create table public.hero_loadouts (
  id uuid primary key default gen_random_uuid(),
  account_hero_id uuid not null unique references public.account_heroes(id) on delete cascade,
  head_equipment_id uuid references public.equipment_catalog(id) on delete restrict,
  armor_equipment_id uuid references public.equipment_catalog(id) on delete restrict,
  pants_equipment_id uuid references public.equipment_catalog(id) on delete restrict,
  shoes_equipment_id uuid references public.equipment_catalog(id) on delete restrict,
  artifact_id uuid references public.artifact_catalog(id) on delete restrict,
  artifact_star smallint check (artifact_star is null or artifact_star between 1 and 6),
  stone_type text check (stone_type is null or stone_type in ('Blue', 'Yellow', 'Purple', 'Green', 'Red', 'Orange', 'Golden')),
  stone_star smallint check (stone_star is null or stone_star between 1 and 6),
  stone_description text check (stone_description is null or length(stone_description) <= 2000),
  stone_custom_effect text check (stone_custom_effect is null or length(stone_custom_effect) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((artifact_id is null) = (artifact_star is null)),
  check ((stone_type is null and stone_star is null and stone_description is null and stone_custom_effect is null) or stone_type is not null)
);
create trigger hero_loadouts_updated_at before update on public.hero_loadouts for each row execute function public.set_updated_at();

-- Preserve old details as private JSON; expose only whether a legacy record exists.
create table public.hero_loadout_legacy_archive (
  account_hero_id uuid primary key references public.account_heroes(id) on delete cascade,
  equipment jsonb not null default '[]'::jsonb,
  artifacts jsonb not null default '[]'::jsonb,
  stones jsonb not null default '[]'::jsonb,
  has_legacy_items boolean not null default true,
  archived_at timestamptz not null default now()
);
insert into public.hero_loadout_legacy_archive (account_hero_id, equipment, artifacts, stones, has_legacy_items)
select ah.id,
  coalesce((select jsonb_agg(to_jsonb(e) order by e.id) from public.hero_equipment e where e.account_hero_id = ah.id), '[]'::jsonb),
  coalesce((select jsonb_agg(to_jsonb(a) order by a.id) from public.hero_artifacts a where a.account_hero_id = ah.id), '[]'::jsonb),
  coalesce((select jsonb_agg(to_jsonb(s) order by s.slot, s.id) from public.hero_stones s where s.account_hero_id = ah.id), '[]'::jsonb),
  true
from public.account_heroes ah
where exists (select 1 from public.hero_equipment e where e.account_hero_id = ah.id)
   or exists (select 1 from public.hero_artifacts a where a.account_hero_id = ah.id)
   or exists (select 1 from public.hero_stones s where s.account_hero_id = ah.id)
on conflict (account_hero_id) do nothing;

insert into public.hero_loadouts (account_hero_id)
select id from public.account_heroes where owned
on conflict (account_hero_id) do nothing;
create or replace function public.ensure_owned_hero_loadout()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.owned then
    insert into public.hero_loadouts (account_hero_id) values (new.id)
    on conflict (account_hero_id) do nothing;
  end if;
  return new;
end;
$$;
create trigger account_hero_loadout_after_owned after insert or update of owned on public.account_heroes
for each row execute function public.ensure_owned_hero_loadout();

create or replace function public.save_hero_build_details(
  p_account_hero_id uuid, p_haki jsonb, p_loadout jsonb, p_exclusive_equipment jsonb
)
returns void language plpgsql security definer set search_path = public as $$
declare
  account_hero public.account_heroes%rowtype;
  hero_faction public.hero_faction;
  hero_role text;
  equipment_id uuid;
  equipment_slot public.hero_equipment_slot;
  artifact_id uuid;
  artifact_star smallint;
  stone_type text;
  stone_star smallint;
begin
  select * into account_hero from public.account_heroes where id = p_account_hero_id for update;
  if not found or not account_hero.owned then raise exception 'HERO_NOT_OWNED' using errcode = 'P0001'; end if;
  if jsonb_typeof(p_haki) <> 'array' or jsonb_array_length(p_haki) > 5 or jsonb_typeof(p_loadout) <> 'object'
     or (p_exclusive_equipment is not null and jsonb_typeof(p_exclusive_equipment) <> 'object') then
    raise exception 'INVALID_BUILD_DETAILS' using errcode = '22023';
  end if;
  select faction, role into hero_faction, hero_role from public.heroes where id = account_hero.hero_id;

  if exists (select 1 from jsonb_to_recordset(p_haki) as h(stage smallint, haki_type public.haki_type) where h.stage is null or h.haki_type is null)
     or (select count(distinct h.stage) from jsonb_to_recordset(p_haki) as h(stage smallint)) <> jsonb_array_length(p_haki)
     or exists (select 1 from jsonb_to_recordset(p_haki) as h(stage smallint) where h.stage < 1 or h.stage > 5) then
    raise exception 'INVALID_BUILD_DETAILS' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_to_recordset(p_haki) as h(stage smallint) where h.stage > case account_hero.rank when 'E1' then 1 when 'E2' then 2 when 'E3' then 3 when 'E4' then 4 when 'E5' then 5 else 0 end) then
    raise exception 'HAKI_STAGE_LOCKED' using errcode = 'P0001';
  end if;

  for equipment_id, equipment_slot in select selection.id, selection.slot from (values
    (nullif(p_loadout->>'headEquipmentId', '')::uuid, 'head'::public.hero_equipment_slot),
    (nullif(p_loadout->>'armorEquipmentId', '')::uuid, 'armor'::public.hero_equipment_slot),
    (nullif(p_loadout->>'pantsEquipmentId', '')::uuid, 'pants'::public.hero_equipment_slot),
    (nullif(p_loadout->>'shoesEquipmentId', '')::uuid, 'shoes'::public.hero_equipment_slot)
  ) as selection(id, slot) loop
    if equipment_id is not null and not exists (
      select 1 from public.equipment_catalog e where e.id = equipment_id and e.slot = equipment_slot and e.rarity = 'RED' and e.star_level = 6
        and (e.role_restriction is null or e.role_restriction::text = upper(coalesce(hero_role, '')))
    ) then raise exception 'EQUIPMENT_NOT_COMPATIBLE' using errcode = 'P0001'; end if;
  end loop;

  artifact_id := nullif(p_loadout->>'artifactId', '')::uuid;
  artifact_star := nullif(p_loadout->>'artifactStar', '')::smallint;
  if (artifact_id is null) <> (artifact_star is null) then raise exception 'INVALID_LOADOUT' using errcode = '22023'; end if;
  if artifact_id is not null and not exists (
    select 1 from public.artifact_catalog a where a.id = artifact_id and a.quality = 6 and a.source_status = 'Released in APK data'
      and a.effects_by_star @> jsonb_build_array(jsonb_build_object('star', artifact_star))
  ) then raise exception 'ARTIFACT_NOT_COMPATIBLE' using errcode = 'P0001'; end if;

  stone_type := nullif(p_loadout->>'stoneType', '');
  stone_star := nullif(p_loadout->>'stoneStar', '')::smallint;
  if stone_type is null and (stone_star is not null or nullif(p_loadout->>'stoneDescription', '') is not null or nullif(p_loadout->>'stoneCustomEffect', '') is not null) then
    raise exception 'INVALID_STONE' using errcode = '22023';
  end if;
  if stone_type is not null and stone_type not in ('Blue', 'Yellow', 'Purple', 'Green', 'Red', 'Orange', 'Golden') then raise exception 'INVALID_STONE' using errcode = '22023'; end if;
  if stone_star is not null and stone_star not between 1 and 6 then raise exception 'INVALID_STONE' using errcode = '22023'; end if;
  if length(coalesce(p_loadout->>'stoneDescription', '')) > 2000 or length(coalesce(p_loadout->>'stoneCustomEffect', '')) > 2000 then raise exception 'INVALID_STONE' using errcode = '22023'; end if;

  delete from public.hero_haki_selections where account_hero_id = p_account_hero_id;
  insert into public.hero_haki_selections (account_hero_id, stage, haki_type)
  select p_account_hero_id, h.stage, h.haki_type from jsonb_to_recordset(p_haki) as h(stage smallint, haki_type public.haki_type);
  insert into public.hero_loadouts (account_hero_id, head_equipment_id, armor_equipment_id, pants_equipment_id, shoes_equipment_id, artifact_id, artifact_star, stone_type, stone_star, stone_description, stone_custom_effect)
  values (p_account_hero_id, nullif(p_loadout->>'headEquipmentId', '')::uuid, nullif(p_loadout->>'armorEquipmentId', '')::uuid,
    nullif(p_loadout->>'pantsEquipmentId', '')::uuid, nullif(p_loadout->>'shoesEquipmentId', '')::uuid, artifact_id, artifact_star,
    stone_type, stone_star, nullif(p_loadout->>'stoneDescription', ''), nullif(p_loadout->>'stoneCustomEffect', ''))
  on conflict (account_hero_id) do update set head_equipment_id = excluded.head_equipment_id, armor_equipment_id = excluded.armor_equipment_id,
    pants_equipment_id = excluded.pants_equipment_id, shoes_equipment_id = excluded.shoes_equipment_id, artifact_id = excluded.artifact_id,
    artifact_star = excluded.artifact_star, stone_type = excluded.stone_type, stone_star = excluded.stone_star,
    stone_description = excluded.stone_description, stone_custom_effect = excluded.stone_custom_effect;
  delete from public.hero_exclusive_equipment where account_hero_id = p_account_hero_id;
  if p_exclusive_equipment is not null then
    insert into public.hero_exclusive_equipment (account_hero_id, role_level, rank_group_level, notes)
    values (p_account_hero_id, nullif(p_exclusive_equipment->>'role_level', '')::integer,
      nullif(p_exclusive_equipment->>'rank_group_level', '')::integer, nullif(p_exclusive_equipment->>'notes', ''));
  end if;
end;
$$;
drop function if exists public.save_hero_build_details(uuid, jsonb, jsonb, jsonb, jsonb, jsonb);
revoke all on function public.save_hero_build_details(uuid, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.save_hero_build_details(uuid, jsonb, jsonb, jsonb) to service_role;

alter table public.equipment_catalog enable row level security;
alter table public.artifact_catalog enable row level security;
alter table public.hero_loadouts enable row level security;
alter table public.hero_loadout_legacy_archive enable row level security;
grant select on public.equipment_catalog, public.artifact_catalog, public.hero_loadouts to anon, authenticated;
grant select (account_hero_id, has_legacy_items) on public.hero_loadout_legacy_archive to anon, authenticated;
grant all on public.equipment_catalog, public.artifact_catalog, public.hero_loadouts, public.hero_loadout_legacy_archive to service_role;
create policy "Public read equipment catalog" on public.equipment_catalog for select to anon, authenticated using (true);
create policy "Public read artifact catalog" on public.artifact_catalog for select to anon, authenticated using (true);
create policy "Public read hero loadouts" on public.hero_loadouts for select to anon, authenticated using (true);
create policy "Public read archived loadout state" on public.hero_loadout_legacy_archive for select to anon, authenticated using (true);
revoke insert, update, delete, truncate, references, trigger on public.equipment_catalog, public.artifact_catalog, public.hero_loadouts, public.hero_loadout_legacy_archive from anon, authenticated;
revoke select on public.hero_loadout_legacy_archive from anon, authenticated;
grant select (account_hero_id, has_legacy_items) on public.hero_loadout_legacy_archive to anon, authenticated;

-- No unverified equipment statistics are fabricated; these catalog entries are explicitly pending verified stats.
insert into public.equipment_catalog (name, slot, variant, role_restriction, rarity, star_level, stats, bonus_effect, data_verified)
select 'Pakaian Camar', item.slot::public.hero_equipment_slot, 'standard', null, 'RED', 6, null, null, false
from (values ('head'), ('armor'), ('pants'), ('shoes')) as item(slot)
on conflict do nothing;
insert into public.equipment_catalog (name, slot, variant, role_restriction, rarity, star_level, stats, bonus_effect, data_verified)
select 'Pakaian Camar Enhanced', item.slot::public.hero_equipment_slot, 'enhanced', item_role.role::public.hero_role_class, 'RED', 6, null, null, false
from (values ('head'), ('armor'), ('pants'), ('shoes')) as item(slot)
cross join (values ('SLASHER'), ('SHOOTER'), ('FIGHTER'), ('SUPPORT'), ('CAPTAIN')) as item_role(role)
on conflict do nothing;
