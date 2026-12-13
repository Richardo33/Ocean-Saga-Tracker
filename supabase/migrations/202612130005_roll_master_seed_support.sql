-- Seeded master heroes remain independent from account progress. Create the default account row
-- only when the first roll is saved, so Roll Counter can initialize ownership correctly.
create or replace function public.save_roll_event(p_name text, p_results jsonb, p_request_key uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event_id uuid;
  v_item record;
  v_owned boolean;
  v_dupe_delta integer;
  v_result_count integer;
begin
  if p_name is null or length(trim(p_name)) < 1 or length(trim(p_name)) > 160 then
    raise exception 'INVALID_EVENT_NAME' using errcode = '22023';
  end if;
  if p_request_key is null or jsonb_typeof(p_results) <> 'array' or jsonb_array_length(p_results) < 1 or jsonb_array_length(p_results) > 500 then
    raise exception 'INVALID_ROLL_RESULTS' using errcode = '22023';
  end if;

  if exists (
    select 1 from jsonb_to_recordset(p_results) as r("heroId" uuid, quantity integer)
    where r."heroId" is null or r.quantity is null or r.quantity < 1 or r.quantity > 99999
  ) or (select count(*) from jsonb_to_recordset(p_results) as r("heroId" uuid, quantity integer))
      <> (select count(distinct r."heroId") from jsonb_to_recordset(p_results) as r("heroId" uuid, quantity integer)) then
    raise exception 'INVALID_ROLL_RESULTS' using errcode = '22023';
  end if;

  -- Create default account rows lazily; master seeding never writes account progress.
  insert into public.account_heroes (hero_id)
  select r."heroId" from jsonb_to_recordset(p_results) as r("heroId" uuid, quantity integer)
  on conflict (hero_id) do nothing;

  perform ah.id
    from public.account_heroes ah
    join jsonb_to_recordset(p_results) as r("heroId" uuid, quantity integer) on r."heroId" = ah.hero_id
   order by ah.hero_id
   for update of ah;
  get diagnostics v_result_count = row_count;
  if v_result_count <> jsonb_array_length(p_results) then
    raise exception 'UNKNOWN_HERO' using errcode = '23503';
  end if;

  insert into public.roll_events (name, request_key)
  values (trim(p_name), p_request_key)
  on conflict (request_key) do nothing
  returning id into v_event_id;
  if v_event_id is null then
    select id into v_event_id from public.roll_events where request_key = p_request_key;
    return v_event_id;
  end if;

  for v_item in select r."heroId" as hero_id, r.quantity from jsonb_to_recordset(p_results) as r("heroId" uuid, quantity integer) order by r."heroId"
  loop
    select owned into v_owned from public.account_heroes where hero_id = v_item.hero_id for update;
    v_dupe_delta := case when v_owned then v_item.quantity else greatest(v_item.quantity - 1, 0) end;

    if v_owned then
      update public.account_heroes set dupe_stock = dupe_stock + v_dupe_delta where hero_id = v_item.hero_id;
    else
      update public.account_heroes set owned = true, rank = 'B5', dupe_stock = v_dupe_delta where hero_id = v_item.hero_id;
    end if;

    insert into public.roll_results (event_id, hero_id, quantity) values (v_event_id, v_item.hero_id, v_item.quantity);
    if v_dupe_delta > 0 then
      insert into public.hero_stock_transactions (hero_id, type, quantity, roll_event_id)
      values (v_item.hero_id, 'ROLL', v_dupe_delta, v_event_id);
    end if;
  end loop;
  return v_event_id;
end;
$$;

revoke all on function public.save_roll_event(text, jsonb, uuid) from public, anon, authenticated;
grant execute on function public.save_roll_event(text, jsonb, uuid) to service_role;
