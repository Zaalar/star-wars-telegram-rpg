insert into planets (slug, name, unlock_level, travel_cost, travel_risk_chance, economy_modifiers)
values
  ('tatooine', 'Татуин', 1, 0, 5, '{"jobs":0.85,"shop":0.9}'),
  ('nar-shaddaa', 'Нар-Шаддаа', 7, 180, 10, '{"jobs":1.1,"shop":1.05}'),
  ('coruscant', 'Корусант', 7, 320, 4, '{"jobs":1.35,"shop":1.25}')
on conflict (slug) do update set
  name = excluded.name,
  unlock_level = excluded.unlock_level,
  travel_cost = excluded.travel_cost,
  travel_risk_chance = excluded.travel_risk_chance,
  economy_modifiers = excluded.economy_modifiers;

insert into jobs (planet_id, name, description, energy_cost, reward_min, reward_max, exp_reward, risk_chance, hp_risk_loss, alignment_delta)
select planets.id, data.name, data.description, data.energy_cost, data.reward_min, data.reward_max, data.exp_reward, data.risk_chance, data.hp_risk_loss, data.alignment_delta
from planets
join (
  values
    ('tatooine', 'Разбор металлолома', 'Обшарь обломки за пределами Мос-Айсли и найди рабочие детали.', 24, 35, 65, 35, 5, 5, 0),
    ('tatooine', 'Охрана влаговой фермы', 'Защити фермерский караван от налётчиков.', 45, 90, 145, 80, 15, 15, 1),
    ('nar-shaddaa', 'Выбивание долгов в кантине', 'Собери долги на нижних уровнях.', 36, 85, 140, 70, 12, 10, -1),
    ('nar-shaddaa', 'Сопровождение контрабанды', 'Проведи груз через спорный док.', 65, 170, 260, 120, 22, 20, -2),
    ('coruscant', 'Курьер Сената', 'Доставь зашифрованные данные через город-планету.', 42, 130, 210, 90, 8, 8, 1),
    ('coruscant', 'Дипломатическая охрана', 'Охраняй встречу дипломатов высокого уровня.', 78, 260, 380, 160, 14, 18, 2)
) as data(slug, name, description, energy_cost, reward_min, reward_max, exp_reward, risk_chance, hp_risk_loss, alignment_delta)
on data.slug = planets.slug
where not exists (
  select 1
  from jobs
  where jobs.planet_id = planets.id
    and jobs.name = data.name
);

update jobs
set energy_cost = data.energy_cost,
    reward_min = data.reward_min,
    reward_max = data.reward_max,
    exp_reward = data.exp_reward,
    risk_chance = data.risk_chance,
    hp_risk_loss = data.hp_risk_loss,
    alignment_delta = data.alignment_delta
from planets
join (
  values
    ('tatooine', 'Разбор металлолома', 24, 35, 65, 35, 5, 5, 0),
    ('tatooine', 'Охрана влаговой фермы', 45, 90, 145, 80, 15, 15, 1),
    ('nar-shaddaa', 'Выбивание долгов в кантине', 36, 85, 140, 70, 12, 10, -1),
    ('nar-shaddaa', 'Сопровождение контрабанды', 65, 170, 260, 120, 22, 20, -2),
    ('coruscant', 'Курьер Сената', 42, 130, 210, 90, 8, 8, 1),
    ('coruscant', 'Дипломатическая охрана', 78, 260, 380, 160, 14, 18, 2)
) as data(slug, name, energy_cost, reward_min, reward_max, exp_reward, risk_chance, hp_risk_loss, alignment_delta)
on data.slug = planets.slug
where jobs.planet_id = planets.id
  and jobs.name = data.name;

insert into items (planet_id, name, type, price, stat_bonuses)
select planet_id, name, type, price, stat_bonuses::jsonb
from (
  select null::bigint as planet_id, 'Учебный виброклинок' as name, 'weapon' as type, 120 as price, '{"attack":4}' as stat_bonuses
  union all select null::bigint, 'Усиленная лётная куртка', 'armor', 140, '{"armor":3}'
  union all select null::bigint, 'Аптечка', 'consumable', 60, '{"hp":45}'
  union all select null::bigint, 'Энергетическая ячейка', 'consumable', 85, '{"energy":25}'
  union all select planets.id, 'Татуинский бластер из лома', 'weapon', 240, '{"attack":8}' from planets where slug = 'tatooine'
  union all select planets.id, 'Скрытый бластер Нар-Шаддаа', 'weapon', 360, '{"attack":12}' from planets where slug = 'nar-shaddaa'
  union all select planets.id, 'Броня стражи Корусанта', 'armor', 520, '{"armor":12}' from planets where slug = 'coruscant'
) as data
where not exists (
  select 1
  from items
  where items.name = data.name
    and coalesce(items.planet_id, 0) = coalesce(data.planet_id, 0)
);

update jobs set name = data.name, description = data.description
from (
  values
    ('Junk Salvage', 'Разбор металлолома', 'Обшарь обломки за пределами Мос-Айсли и найди рабочие детали.'),
    ('Moisture Farm Guard', 'Охрана влаговой фермы', 'Защити фермерский караван от налётчиков.'),
    ('Cantina Enforcement', 'Выбивание долгов в кантине', 'Собери долги на нижних уровнях.'),
    ('Smuggler Escort', 'Сопровождение контрабанды', 'Проведи груз через спорный док.'),
    ('Senate Courier', 'Курьер Сената', 'Доставь зашифрованные данные через город-планету.'),
    ('Security Detail', 'Дипломатическая охрана', 'Охраняй встречу дипломатов высокого уровня.')
) as data(old_name, name, description)
where jobs.name = data.old_name;

update items set name = data.name
from (
  values
    ('Training Vibroblade', 'Учебный виброклинок'),
    ('Padded Flight Jacket', 'Усиленная лётная куртка'),
    ('Medpac', 'Аптечка'),
    ('Energy Cell', 'Энергетическая ячейка'),
    ('Tatooine Scrap Blaster', 'Татуинский бластер из лома'),
    ('Nar Shaddaa Holdout Blaster', 'Скрытый бластер Нар-Шаддаа'),
    ('Coruscant Guard Armor', 'Броня стражи Корусанта')
) as data(old_name, name)
where items.name = data.old_name;

delete from jobs
where id in (
  select id
  from (
    select id, row_number() over (partition by planet_id, name order by id) as rn
    from jobs
  ) duplicates
  where rn > 1
);

delete from items
where id in (
  select id
  from (
    select id, row_number() over (partition by coalesce(planet_id, 0), name order by id) as rn
    from items
  ) duplicates
  where rn > 1
);
