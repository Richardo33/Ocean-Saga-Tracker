-- Keep account notes private while allowing the public collection to display non-sensitive fields.
revoke select on table public.account_heroes from anon, authenticated;
grant select (id, hero_id, owned, rank, level, power, dupe_stock, priority, created_at, updated_at)
  on table public.account_heroes to anon, authenticated;
