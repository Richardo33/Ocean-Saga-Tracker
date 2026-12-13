-- Initial known inventory facts supplied in the project brief.
-- Unknown hero factions and account progression are intentionally left unseeded until confirmed.
insert into public.devil_fruits (name, rarity)
values ('Suna Suna no Mi', 'S'), ('Gasu Gasu no Mi', 'S')
on conflict (name) do nothing;

insert into public.teams (name, mode)
values
  ('Main Team', 'main'),
  ('Corrida Team 1', 'corrida'),
  ('Corrida Team 2', 'corrida'),
  ('Corrida Team 3', 'corrida')
on conflict (mode, name) do nothing;
