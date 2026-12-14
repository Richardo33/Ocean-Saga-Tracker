-- Normalize equipment catalog data without changing catalog row IDs or saved loadouts.
alter table public.equipment_catalog
  add column catalog_key text,
  add column set_name text,
  add column base_stats jsonb not null default '[]'::jsonb,
  add column primary_bonuses jsonb not null default '[]'::jsonb,
  add column class_bonuses jsonb not null default '[]'::jsonb,
  add column set_bonuses jsonb not null default '[]'::jsonb,
  add column set_bonus_needs_confirmation boolean not null default false;
alter table public.equipment_catalog rename column role_restriction to class_bonus_for;

update public.equipment_catalog
set set_name = case
  when variant = 'standard' then 'Seagull'
  when class_bonus_for = 'CAPTAIN' then 'Feather'
  when class_bonus_for = 'SLASHER' then 'Cowboy'
  when class_bonus_for = 'SHOOTER' then 'Royal'
  when class_bonus_for = 'SUPPORT' then 'Python'
  when class_bonus_for = 'FIGHTER' then 'Bull King'
end;
update public.equipment_catalog
set catalog_key = lower(replace(set_name, ' ', '_')) || '_' || slot::text,
    name = set_name || case slot when 'head' then ' Hat' when 'armor' then ' Top' when 'pants' then case when set_name = 'Python' then ' Skirt' else ' Pants' end when 'shoes' then case when set_name = 'Python' then ' Clogs' else ' Boots' end end;
alter table public.equipment_catalog alter column catalog_key set not null;
create unique index equipment_catalog_catalog_key_unique on public.equipment_catalog (catalog_key);
alter table public.hero_loadouts add column stone_updated_at timestamptz;
update public.hero_loadouts set stone_updated_at = updated_at where stone_type is not null;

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
  insert into public.hero_loadouts (account_hero_id, head_equipment_id, armor_equipment_id, pants_equipment_id, shoes_equipment_id, artifact_id, artifact_star, stone_type, stone_star, stone_description, stone_custom_effect, stone_updated_at)
  values (p_account_hero_id, nullif(p_loadout->>'headEquipmentId', '')::uuid, nullif(p_loadout->>'armorEquipmentId', '')::uuid,
    nullif(p_loadout->>'pantsEquipmentId', '')::uuid, nullif(p_loadout->>'shoesEquipmentId', '')::uuid, artifact_id, artifact_star,
    stone_type, stone_star, nullif(p_loadout->>'stoneDescription', ''), nullif(p_loadout->>'stoneCustomEffect', ''), case when stone_type is null then null else now() end)
  on conflict (account_hero_id) do update set head_equipment_id = excluded.head_equipment_id, armor_equipment_id = excluded.armor_equipment_id,
    pants_equipment_id = excluded.pants_equipment_id, shoes_equipment_id = excluded.shoes_equipment_id, artifact_id = excluded.artifact_id,
    artifact_star = excluded.artifact_star, stone_type = excluded.stone_type, stone_star = excluded.stone_star,
    stone_description = excluded.stone_description, stone_custom_effect = excluded.stone_custom_effect,
    stone_updated_at = case when (hero_loadouts.stone_type, hero_loadouts.stone_star, hero_loadouts.stone_description, hero_loadouts.stone_custom_effect)
      is distinct from (excluded.stone_type, excluded.stone_star, excluded.stone_description, excluded.stone_custom_effect)
      then case when excluded.stone_type is null then null else now() end else hero_loadouts.stone_updated_at end;
  delete from public.hero_exclusive_equipment where account_hero_id = p_account_hero_id;
  if p_exclusive_equipment is not null then
    insert into public.hero_exclusive_equipment (account_hero_id, role_level, rank_group_level, notes)
    values (p_account_hero_id, nullif(p_exclusive_equipment->>'role_level', '')::integer,
      nullif(p_exclusive_equipment->>'rank_group_level', '')::integer, nullif(p_exclusive_equipment->>'notes', ''));
  end if;
end;
$$;

