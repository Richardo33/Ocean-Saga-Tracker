update public.team_members set position = case when slot between 1 and 2 then 'front'::public.team_position else 'back'::public.team_position end;

create or replace function public.save_team_lineup(p_team_id uuid, p_members jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare member_count integer;
begin
  if jsonb_typeof(p_members) <> 'array' then
    raise exception 'INVALID_LINEUP';
  end if;

  member_count := jsonb_array_length(p_members);
  if member_count > 6 then
    raise exception 'INVALID_LINEUP';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(p_members) as item(account_hero_id uuid, position public.team_position, slot integer)
    where item.account_hero_id is null
      or item.position is null
      or item.slot is null
      or item.slot not between 1 and 6
      or (item.slot between 1 and 2 and item.position <> 'front')
      or (item.slot between 3 and 6 and item.position <> 'back')
  ) then
    raise exception 'INVALID_LINEUP';
  end if;

  if (select count(distinct item.slot) from jsonb_to_recordset(p_members) as item(slot integer)) <> member_count
    or (select count(distinct item.account_hero_id) from jsonb_to_recordset(p_members) as item(account_hero_id uuid)) <> member_count then
    raise exception 'INVALID_LINEUP';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(p_members) as item(account_hero_id uuid)
    left join public.account_heroes ah on ah.id = item.account_hero_id
    where ah.id is null or ah.owned is not true
  ) then
    raise exception 'HERO_NOT_OWNED';
  end if;

  if not exists (select 1 from public.teams where id = p_team_id) then
    raise exception 'TEAM_NOT_FOUND';
  end if;

  delete from public.team_members where team_id = p_team_id;
  insert into public.team_members (team_id, account_hero_id, position, slot)
  select p_team_id, item.account_hero_id, item.position, item.slot
  from jsonb_to_recordset(p_members) as item(account_hero_id uuid, position public.team_position, slot integer)
  order by item.slot;
end;
$$;

revoke all on function public.save_team_lineup(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.save_team_lineup(uuid, jsonb) to service_role;

