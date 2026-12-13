alter table public.heroes
  add column if not exists seed_id text,
  add column if not exists rarity text not null default 'SS';

do $$ begin
  if not exists (
    select 1 from pg_constraint
     where conname = 'heroes_rarity_ss_only'
       and conrelid = 'public.heroes'::regclass
  ) then
    alter table public.heroes
      add constraint heroes_rarity_ss_only check (rarity = 'SS');
  end if;
end $$;

create unique index if not exists heroes_seed_id_unique
  on public.heroes (seed_id);
