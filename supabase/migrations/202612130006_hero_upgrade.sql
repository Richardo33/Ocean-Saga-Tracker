-- Phase 4: sequential, atomic hero rank upgrades with a complete stock ledger.
alter table public.hero_stock_transactions
  drop constraint if exists upgrade_transaction_decreases_stock;

alter table public.hero_stock_transactions
  drop constraint if exists hero_stock_transactions_quantity_check;

alter table public.hero_stock_transactions
  drop constraint if exists hero_stock_transactions_quantity_valid;

alter table public.hero_stock_transactions
  add constraint hero_stock_transactions_quantity_valid
  check (quantity <> 0 or type = 'UPGRADE');

alter table public.hero_stock_transactions
  add constraint upgrade_transaction_nonpositive_stock
  check (type <> 'UPGRADE' or quantity <= 0);

create or replace function public.upgrade_account_hero(p_hero_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  account_hero public.account_heroes%rowtype;
  next_rank public.hero_rank;
  dupe_cost integer;
begin
  select * into account_hero
    from public.account_heroes
    where hero_id = p_hero_id
    for update;

  if not found or not account_hero.owned or account_hero.rank is null then
    raise exception 'HERO_NOT_OWNED' using errcode = 'P0001';
  end if;

  case account_hero.rank
    when 'B5' then next_rank := 'B6'; dupe_cost := 1;
    when 'B6' then next_rank := 'B7'; dupe_cost := 0;
    when 'B7' then next_rank := 'B8'; dupe_cost := 0;
    when 'B8' then next_rank := 'B9'; dupe_cost := 1;
    when 'B9' then next_rank := 'B10'; dupe_cost := 2;
    when 'B10' then next_rank := 'E1'; dupe_cost := 2;
    when 'E1' then next_rank := 'E2'; dupe_cost := 3;
    when 'E2' then next_rank := 'E3'; dupe_cost := 3;
    when 'E3' then next_rank := 'E4'; dupe_cost := 3;
    when 'E4' then next_rank := 'E5'; dupe_cost := 5;
    else raise exception 'MAX_RANK_REACHED' using errcode = 'P0001';
  end case;

  if account_hero.dupe_stock < dupe_cost then
    raise exception 'INSUFFICIENT_DUPES' using errcode = 'P0001';
  end if;

  update public.account_heroes
    set rank = next_rank,
        dupe_stock = dupe_stock - dupe_cost
    where id = account_hero.id;

  insert into public.hero_stock_transactions (hero_id, type, quantity, from_rank, to_rank)
    values (p_hero_id, 'UPGRADE', -dupe_cost, account_hero.rank, next_rank);

  return jsonb_build_object(
    'rank', next_rank,
    'dupeStock', account_hero.dupe_stock - dupe_cost,
    'dupeCost', dupe_cost
  );
end;
$$;

revoke all on function public.upgrade_account_hero(uuid) from public, anon, authenticated;
grant execute on function public.upgrade_account_hero(uuid) to service_role;
