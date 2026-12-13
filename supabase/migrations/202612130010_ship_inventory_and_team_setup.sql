create or replace function public.save_team_setup(p_team_id uuid, p_ship_id uuid, p_members jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_ship_id is not null and not exists (select 1 from public.ships where id = p_ship_id) then
    raise exception 'SHIP_NOT_FOUND';
  end if;

  perform public.save_team_lineup(p_team_id, p_members);

  update public.teams
  set ship_id = p_ship_id
  where id = p_team_id;

  if not found then
    raise exception 'TEAM_NOT_FOUND';
  end if;
end;
$$;

revoke all on function public.save_team_setup(uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.save_team_setup(uuid, uuid, jsonb) to service_role;
