-- Phase 5: replace the per-hero build configuration atomically.
create or replace function public.save_hero_build_details(
  p_account_hero_id uuid,
  p_haki jsonb,
  p_equipment jsonb,
  p_artifacts jsonb,
  p_stones jsonb,
  p_exclusive_equipment jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  account_hero public.account_heroes%rowtype;
  max_stage smallint;
begin
  select * into account_hero
    from public.account_heroes
    where id = p_account_hero_id
    for update;

  if not found or not account_hero.owned then
    raise exception 'HERO_NOT_OWNED' using errcode = 'P0001';
  end if;

  if jsonb_typeof(p_haki) <> 'array' or jsonb_array_length(p_haki) > 5
     or jsonb_typeof(p_equipment) <> 'array' or jsonb_array_length(p_equipment) > 12
     or jsonb_typeof(p_artifacts) <> 'array' or jsonb_array_length(p_artifacts) > 20
     or jsonb_typeof(p_stones) <> 'array' or jsonb_array_length(p_stones) > 12
     or (p_exclusive_equipment is not null and jsonb_typeof(p_exclusive_equipment) <> 'object') then
    raise exception 'INVALID_BUILD_DETAILS' using errcode = '22023';
  end if;

  max_stage := case account_hero.rank
    when 'E1' then 1 when 'E2' then 2 when 'E3' then 3 when 'E4' then 4 when 'E5' then 5
    else 0
  end;
  if exists (
    select 1 from jsonb_to_recordset(p_haki) as h(stage smallint, haki_type public.haki_type)
    where h.stage > max_stage
  ) then
    raise exception 'HAKI_STAGE_LOCKED' using errcode = 'P0001';
  end if;

  delete from public.hero_haki_selections where account_hero_id = p_account_hero_id;
  insert into public.hero_haki_selections (account_hero_id, stage, haki_type)
  select p_account_hero_id, h.stage, h.haki_type
    from jsonb_to_recordset(p_haki) as h(stage smallint, haki_type public.haki_type);

  delete from public.hero_equipment where account_hero_id = p_account_hero_id;
  insert into public.hero_equipment (account_hero_id, slot, name, rarity, level, enhancement, image_url)
  select p_account_hero_id, e.slot, e.name, e.rarity, e.level, e.enhancement, e.image_url
    from jsonb_to_recordset(p_equipment) as e(slot text, name text, rarity text, level integer, enhancement integer, image_url text);

  delete from public.hero_artifacts where account_hero_id = p_account_hero_id;
  insert into public.hero_artifacts (account_hero_id, artifact_name, level, rank, image_url)
  select p_account_hero_id, a.artifact_name, a.level, a.rank, a.image_url
    from jsonb_to_recordset(p_artifacts) as a(artifact_name text, level integer, rank text, image_url text);

  delete from public.hero_stones where account_hero_id = p_account_hero_id;
  insert into public.hero_stones (account_hero_id, slot, stone_name, type, level, rarity)
  select p_account_hero_id, s.slot, s.stone_name, s.type, s.level, s.rarity
    from jsonb_to_recordset(p_stones) as s(slot smallint, stone_name text, type text, level integer, rarity text);

  delete from public.hero_exclusive_equipment where account_hero_id = p_account_hero_id;
  if p_exclusive_equipment is not null then
    insert into public.hero_exclusive_equipment (account_hero_id, role_level, rank_group_level, notes)
    values (
      p_account_hero_id,
      nullif(p_exclusive_equipment->>'role_level', '')::integer,
      nullif(p_exclusive_equipment->>'rank_group_level', '')::integer,
      nullif(p_exclusive_equipment->>'notes', '')
    );
  end if;
end;
$$;

revoke all on function public.save_hero_build_details(uuid, jsonb, jsonb, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.save_hero_build_details(uuid, jsonb, jsonb, jsonb, jsonb, jsonb) to service_role;
