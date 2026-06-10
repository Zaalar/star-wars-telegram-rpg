# Star Wars Telegram RPG - Development Log

Дата старта журнала: 2026-05-02

## 2026-05-08: Git Project Initialization

- Проект подготовлен к ведению через Git:
  - расширен `.gitignore` под frontend/backend зависимости, сборки, Python-кеши, env-файлы, логи, editor/OS-файлы и локальное `.agent`;
  - репозиторий инициализирован локально;
  - подготовлен первый снимок проекта для коммита.
- Затронутые области:
  - `.gitignore`;
  - `docs/development-log.md`;
  - локальная Git-история проекта.
- Проверки:
  - `git status --short --branch`: проверен список файлов для первого коммита;
  - runtime-тесты не запускались, потому что изменение относится к настройке контроля версий и документации.

## 2026-05-08: Jobs And Travel System Direction

- Принято направление для системы работы и перелётов:
  - работы привязаны к текущей планете персонажа;
  - работа тратит энергию, выдаёт кредиты/опыт и может менять светлую/тёмную сторону;
  - риск работы зависит от типа задания и характеристик персонажа;
  - перелёты между планетами стоят кредиты, могут иметь маршрутные события и открывают разные экономики;
  - MVP должен дать связку `энергия -> работа -> награда -> перелёт -> новые работы`.
- Планируемые области:
  - API-модель планет, работ, маршрутов и результатов;
  - frontend-экраны `Работа` и `Космопорт`;
  - документация текущего поведения после реализации.
- Проверки:
  - пока не запускались: запись фиксирует принятое направление перед началом реализации.

## 2026-05-08: Jobs And Travel MVP Implementation

- Реализован MVP системы работ и перелётов:
  - сервер считает эффективный риск работы по характеристикам персонажа;
  - работы возвращают `effectiveRiskChance`, `skill` и `skillLabel`;
  - осложнение на работе теперь может снизить кредитную награду и снять HP, а стойкость уменьшает кредитный штраф;
  - добавлен чистый модуль формул `jobs_travel_rules.py` и pytest с явными ожидаемыми значениями;
  - добавлен `GET /api/travel/routes` с блокировками маршрутов, текущей планетой и эффективным риском;
  - `POST /api/travel` теперь запрещает перелёт на текущую планету и возвращает событие маршрута;
  - frontend показывает последний holo-log работы/перелёта, риск после навыков и причины блокировки маршрута;
  - добавлена рабочая документация `docs/jobs-travel-working.md`.
- Затронутые области:
  - `api/app/main.py`;
  - `api/app/jobs_travel_rules.py`;
  - `api/tests/test_jobs_travel_rules.py`;
  - `frontend/src/api.ts`;
  - `frontend/src/types.ts`;
  - `frontend/src/App.tsx`;
  - `frontend/src/screens/JobsScreen.tsx`;
  - `frontend/src/screens/TravelScreen.tsx`;
  - `frontend/src/i18n.tsx`;
  - `frontend/src/styles.css`;
  - `docs/jobs-travel-working.md`;
  - `docs/development-log.md`.
- Проверки:
  - `python -m py_compile api/app/main.py api/app/jobs_travel_rules.py api/app/sabacc_rules.py`: успешно;
  - `python -m pytest api/tests/test_jobs_travel_rules.py`: 4 passed;
  - `npm run build` во frontend: успешно;
  - `docker compose config --quiet`: успешно;
  - `GET http://127.0.0.1:3000/api/health`: успешно;
  - `GET http://127.0.0.1:3000/api/travel/routes` с `x-dev-telegram-id=100001`: успешно;
  - `GET http://127.0.0.1:5173/api/health`: успешно;
  - `GET http://127.0.0.1:5173/api/travel/routes` с `x-dev-telegram-id=100001`: успешно;
  - frontend dev server уже доступен на `http://127.0.0.1:5173/`.

## 2026-05-08: Jobs Execute Fix And Starter Route Unlock

- Исправлена ошибка выполнения работ:
  - `POST /api/jobs/execute` падал с `500 Internal Server Error` из-за лишнего SQL-параметра в обновлении персонажа;
  - параметр опыта уровня перенумерован корректно, asyncpg больше не получает неиспользуемый `$7`.
- Сделан первый перелёт доступным на старте:
  - Нар-Шаддаа теперь открыта с 1 уровня в seed-данных;
  - живая dev-БД обновлена тем же значением через `update planets set unlock_level = 1 where slug = 'nar-shaddaa'`;
  - fallback-данные frontend синхронизированы.
- Frontend теперь обновляет игровые данные при открытии экранов `Работа` и `Космопорт`, чтобы не показывать устаревшие маршруты после обновления сервера.
- API-контейнер перезапущен.
- Затронутые области:
  - `api/app/main.py`;
  - `backend/db/seed.sql`;
  - `frontend/src/App.tsx`;
  - `frontend/src/mockData.ts`;
  - `docs/jobs-travel-working.md`;
  - `docs/development-log.md`.
- Проверки:
  - `python -m py_compile api/app/main.py api/app/jobs_travel_rules.py api/app/sabacc_rules.py`: успешно;
  - `python -m pytest api/tests/test_jobs_travel_rules.py`: 4 passed;
  - `npm run build` во frontend: успешно;
  - `docker compose config --quiet`: успешно;
  - `docker compose restart api`: успешно;
  - `GET http://127.0.0.1:5173/api/health`: успешно;
  - `GET http://127.0.0.1:5173/api/travel/routes` с `x-dev-telegram-id=100001`: успешно, Нар-Шаддаа `canTravel=true`;
  - тестовый `POST http://127.0.0.1:5173/api/jobs/execute`: успешно;
  - тестовый `POST http://127.0.0.1:5173/api/travel` на Нар-Шаддаа: успешно;
  - `GET http://127.0.0.1:5173/socket.io/?EIO=4&transport=polling`: 200.

## 2026-05-08: Temporary Level 7 Travel Gate

- Уточнено правило перелётов:
  - перелёты на другие планеты должны открываться с 7 уровня;
  - Нар-Шаддаа и Корусант в seed-данных теперь имеют `unlock_level=7`;
  - новые персонажи временно создаются сразу на 7 уровне с `exp=6000`, чтобы dev-игроки могли тестировать перелёты без прокачки;
  - все существующие персонажи в живой dev-БД обновлены до `level=7`, `exp>=6000`;
  - fallback-персонаж frontend также синхронизирован с 7 уровнем.
- Затронутые области:
  - `api/app/main.py`;
  - `backend/db/seed.sql`;
  - `frontend/src/mockData.ts`;
  - `docs/jobs-travel-working.md`;
  - `docs/development-log.md`.
- Проверки:
  - `python -m py_compile api/app/main.py api/app/jobs_travel_rules.py api/app/sabacc_rules.py`: успешно;
  - `python -m pytest api/tests/test_jobs_travel_rules.py`: 4 passed;
  - `npm run build` во frontend: успешно;
  - `docker compose restart api`: успешно;
  - `docker compose config --quiet`: успешно;
  - `GET http://127.0.0.1:5173/api/health`: успешно;
  - `GET http://127.0.0.1:5173/api/characters/me` с `x-dev-telegram-id=100001`: уровень 7, `exp=6000`;
  - `GET http://127.0.0.1:5173/api/travel/routes` с `x-dev-telegram-id=100001`: Нар-Шаддаа и Корусант `unlockLevel=7`, `canTravel=true`;
  - `GET http://127.0.0.1:5173/socket.io/?EIO=4&transport=polling`: 200.

## 2026-05-08: Energy Recharge And Stacked Consumables

- Реализована новая система энергии:
  - максимум энергии увеличен до `200`;
  - полное восстановление с `0` до `200` занимает 4 часа;
  - чистая формула восстановления вынесена в `api/app/energy_rules.py`;
  - API лениво обновляет энергию при чтении/использовании персонажа;
  - новые персонажи создаются с `energy=200` и `max_energy=200`;
  - живая dev-БД обновлена: всем персонажам выставлены `max_energy=200`, `energy=200`.
- Стоимость работ перебалансирована под 200 энергии:
  - Татуин: 24 / 45;
  - Нар-Шаддаа: 36 / 65;
  - Корусант: 42 / 78.
- Инвентарь переведён на стаки расходников:
  - добавлено поле `inventory.quantity`;
  - одинаковые расходники схлопываются в один слот;
  - покупка расходника увеличивает существующий стек;
  - использование расходника уменьшает стек или удаляет слот, если количество было 1;
  - существующие дубли расходников в dev-БД объединены, удалено 22 лишних слота.
- UI инвентаря:
  - узел `Склад` и кнопка `Инвентарь` открывают вкладку инвентаря, а не магазин;
  - кнопка `Экипировка` открывает вкладку экипировки;
  - расходник применяется кликом по строке;
  - количество показывается как `xN`.
- Добавлена рабочая документация `docs/energy-inventory-working.md`; `docs/jobs-travel-working.md` обновлён по стоимости работ.
- Затронутые области:
  - `api/app/main.py`;
  - `api/app/energy_rules.py`;
  - `api/tests/test_energy_rules.py`;
  - `backend/db/schema.sql`;
  - `backend/db/seed.sql`;
  - `frontend/src/App.tsx`;
  - `frontend/src/types.ts`;
  - `frontend/src/mockData.ts`;
  - `frontend/src/i18n.tsx`;
  - `frontend/src/screens/DashboardScreen.tsx`;
  - `frontend/src/screens/ShopScreen.tsx`;
  - `frontend/src/styles.css`;
  - `docs/energy-inventory-working.md`;
  - `docs/jobs-travel-working.md`;
  - `docs/development-log.md`.
- Проверки:
  - `python -m py_compile api/app/main.py api/app/energy_rules.py api/app/jobs_travel_rules.py api/app/sabacc_rules.py`: успешно;
  - `python -m pytest api/tests/test_energy_rules.py api/tests/test_jobs_travel_rules.py`: 7 passed;
  - `npm run build` во frontend: успешно;
  - `docker compose restart api`: успешно;
  - `docker compose config --quiet`: успешно;
  - `GET http://127.0.0.1:5173/api/health`: успешно;
  - `GET http://127.0.0.1:5173/api/characters/me` с `x-dev-telegram-id=100001`: `energy=200`, `maxEnergy=200`;
  - `GET http://127.0.0.1:5173/api/jobs` с `x-dev-telegram-id=100001`: стоимости работ Татуина 24 и 45;
  - тестовый сценарий нового персонажа: покупка двух энергетических ячеек дала стек `quantity=2`, после работы применение расходника вернуло энергию к 200 и уменьшило стек до `quantity=1`;
  - `GET http://127.0.0.1:5173/socket.io/?EIO=4&transport=polling`: 200.

## 2026-05-08: Equipment Consumable Slot Use

- Исправлено применение расходников из вкладки `Снаряжение`:
  - слот расходника больше не является только отображением первого расходника;
  - слот стал кнопкой, которая вызывает `onUse(inventoryId)`;
  - рядом с названием показывается `xN`, если расходников несколько;
  - добавлены hover/focus-состояния для кликабельного слота.
- Затронутые области:
  - `frontend/src/screens/ShopScreen.tsx`;
  - `frontend/src/styles.css`;
  - `docs/energy-inventory-working.md`;
  - `docs/development-log.md`.
- Проверки:
  - `npm run build` во frontend: успешно;
  - `python -m py_compile api/app/main.py api/app/energy_rules.py api/app/jobs_travel_rules.py`: успешно;
  - `python -m pytest api/tests/test_energy_rules.py api/tests/test_jobs_travel_rules.py`: 7 passed;
  - тестовый сценарий `inventory/use` после траты энергии работой: энергетическая ячейка вернула энергию к `200`.

## 2026-05-08: Separate Inventory Screen And Unequip Action

- Инвентарь отделён от рынка:
  - `Рынок` теперь показывает только список предметов для покупки;
  - добавлен отдельный экран `Инвентарь`;
  - узел `Склад`, quick action `Инвентарь` и пункт `Экипировка` ведут в отдельный инвентарь, а не во вкладку рынка.
- Инвентарь получил KOTOR-like разделы:
  - `Оружие`;
  - `Броня`;
  - `Предметы`;
  - `Квестовые`;
  - `Прочее`.
- Добавлено снятие экипировки:
  - новый endpoint `POST /api/inventory/unequip`;
  - экипированное оружие/броня показывает кнопку `Снять`;
  - после снятия `is_equipped=false`, `equipped_slot=null`.
- Затронутые области:
  - `api/app/main.py`;
  - `frontend/src/api.ts`;
  - `frontend/src/types.ts`;
  - `frontend/src/App.tsx`;
  - `frontend/src/i18n.tsx`;
  - `frontend/src/screens/DashboardScreen.tsx`;
  - `frontend/src/screens/ShopScreen.tsx`;
  - `frontend/src/screens/InventoryScreen.tsx`;
  - `frontend/src/styles.css`;
  - `docs/energy-inventory-working.md`;
  - `docs/development-log.md`.
- Проверки:
  - `npm run build` во frontend: успешно;
  - `python -m py_compile api/app/main.py api/app/energy_rules.py api/app/jobs_travel_rules.py api/app/sabacc_rules.py`: успешно;
  - `python -m pytest api/tests/test_energy_rules.py api/tests/test_jobs_travel_rules.py`: 7 passed;
  - `docker compose restart api`: успешно;
  - `docker compose config --quiet`: успешно;
  - `GET http://127.0.0.1:5173/api/health`: успешно;
  - тестовый сценарий покупки, экипировки и снятия оружия: до снятия `isEquipped=true`, после снятия `isEquipped=false`, `equippedSlot=null`;
  - `GET http://127.0.0.1:5173/socket.io/?EIO=4&transport=polling`: 200.

## 2026-05-08: KOTOR-Like Equipment Section

- Раздел `Экипировка` в инвентаре переделан в KOTOR-like loadout:
  - добавлена отдельная вкладка `Экипировка` первой в списке инвентаря;
  - показана центральная панель персонажа `LOADOUT`;
  - добавлены слоты: правая рука, левая рука, броня, голова, руки, пояс, имплант, щит, быстрый предмет;
  - активные слоты оружия и брони показывают экипированный предмет и кнопку `Снять`;
  - быстрый предмет использует первый расходник из инвентаря и показывает `xN`;
  - остальные слоты пока отображаются пустыми как подготовка под будущие типы экипировки.
- Кнопка `Экипировка` в боковом меню теперь открывает инвентарь сразу на вкладке `Экипировка`.
- Затронутые области:
  - `frontend/src/App.tsx`;
  - `frontend/src/i18n.tsx`;
  - `frontend/src/screens/InventoryScreen.tsx`;
  - `frontend/src/styles.css`;
  - `docs/energy-inventory-working.md`;
  - `docs/development-log.md`.
- Проверки:
  - `npm run build` во frontend: успешно;
  - `python -m py_compile api/app/main.py api/app/energy_rules.py api/app/jobs_travel_rules.py api/app/sabacc_rules.py`: успешно;
  - `python -m pytest api/tests/test_energy_rules.py api/tests/test_jobs_travel_rules.py`: 7 passed.

## 2026-05-08: Equipment Slot Picker Panel

- Добавлена самостоятельная панель выбора предмета для слота экипировки:
  - клик по правой руке открывает доступное оружие;
  - клик по броне открывает доступную броню;
  - клик по быстрому предмету открывает расходники;
  - панель не привязана к разделам инвентаря и не переключает текущую вкладку;
  - в панели можно надеть предмет, снять уже экипированный предмет или применить быстрый расходник.
- Затронутые области:
  - `frontend/src/screens/InventoryScreen.tsx`;
  - `frontend/src/i18n.tsx`;
  - `frontend/src/styles.css`;
  - `docs/energy-inventory-working.md`;
  - `docs/development-log.md`.
- Проверки:
  - `npm run build` во frontend: успешно;
  - `python -m py_compile api/app/main.py api/app/energy_rules.py api/app/jobs_travel_rules.py api/app/sabacc_rules.py`: успешно;
  - `python -m pytest api/tests/test_energy_rules.py api/tests/test_jobs_travel_rules.py`: 7 passed.

## Назначение

Этот документ фиксирует процесс разработки проекта: что уже сделано, какие архитектурные решения приняты, какие проверки прошли, какие риски открыты и что делать дальше.

## Текущее Направление

Проект делается как Telegram Mini App RPG в сеттинге Star Wars/KOTOR.

Текущий стек:

- API: FastAPI + Python.
- Database: PostgreSQL.
- Client: React + TypeScript + Vite.
- UI source: Kimi Code CLI prototype from `kimi/02.05`.
- Deployment baseline: Docker / docker-compose.

Express полностью исключён из проектной архитектуры. NestJS backend оставлен в репозитории как legacy-источник для сверки контрактов до полного удаления.

## Выполнено

### 2026-05-08 - Persistent Pass Badge

- Плашка `ПАС` в Pazaak/Sabacc теперь опирается на состояние `pazaakNpcStands` / `sabaccNpcStands`, а не только на последнее pass-событие.
- Плашка перенесена из маленького аватара соперника в строку имени, чтобы её не обрезало в верхней панели.
- Затронутые области:
  - `frontend/src/screens/CantinaScreen.tsx`;
  - `frontend/src/styles.css`;
  - `docs/pazaak-working.md`;
  - `docs/sabacc-working.md`.
- Проверки:
  - `npm run build` во frontend: успешно.

### 2026-05-08 - Cantina Insufficient Credits Notice

- Исправлена обработка ошибок API на frontend:
  - клиент теперь читает FastAPI-поле `detail`, а не только `message`;
  - `Недостаточно кредитов для ставки` показывается в toast/error panel.
- Старт Pazaak/Sabacc больше не переводит игрока к столу, если сервер отклонил ставку:
  - одиночный матч возвращается на экран ставки;
  - создание/вход в PvP-стол остаётся в лобби/выборе ставки до успешного ответа.
- Затронутые области:
  - `frontend/src/api.ts`;
  - `frontend/src/App.tsx`;
  - `frontend/src/screens/CantinaScreen.tsx`;
  - `docs/pazaak-working.md`;
  - `docs/sabacc-working.md`.
- Проверки:
  - `npm run build` во frontend: успешно.

### 2026-05-08 - Pazaak Hidden Opponent Hand

- Pazaak больше не показывает текстовое `карт: N` рядом с соперником.
- Backend добавил поле `pazaakNpcSideHandCount`, которое отдаёт количество оставшихся боковых карт соперника:
  - в PvP берётся скрытая боковая рука второго игрока;
  - против дилера берётся скрытая боковая рука NPC.
- Frontend отображает этот счётчик как ряд маленьких перевёрнутых карт рядом с аватаром соперника, без раскрытия номиналов.
- Затронутые области:
  - `api/app/main.py`;
  - `frontend/src/types.ts`;
  - `frontend/src/screens/CantinaScreen.tsx`;
  - `frontend/src/styles.css`;
  - `docs/pazaak-working.md`.
- Проверки:
  - `python -m py_compile api/app/main.py api/app/sabacc_rules.py`: успешно;
  - `npm run build` во frontend: успешно;
  - `docker compose restart api`: успешно;
  - `GET http://127.0.0.1:5173/api/health`: успешно;
  - `GET http://127.0.0.1:5173/socket.io/?EIO=4&transport=polling`: успешно.

### 2026-05-02 - Backend Foundation

Создан backend на NestJS + PostgreSQL:

- `backend/src/main.ts`
- `backend/src/app.module.ts`
- `backend/src/database/database.service.ts`
- `backend/src/config/config.service.ts`

Добавлены игровые backend-модули:

- Auth: Telegram `initData` validation + local dev auth through `x-dev-telegram-id`.
- Characters: создание 1 персонажа на 1 Telegram account, стартовые характеристики.
- Planets: список планет и требования для путешествий.
- Jobs: энергия, награды, EXP, alignment, риск потери HP.
- Shop / Inventory: покупка, экипировка, consumables.
- Travel: перелёты между планетами с ценой и риском.
- Combat: асинхронный PvP с серверным расчётом и JSON battle log.
- Minigames: базовый серверный Pazaak и Sabacc.
- Chat: локальный чат планеты.

Добавлена PostgreSQL-схема:

- `backend/db/schema.sql`
- `backend/db/seed.sql`

Добавлена инфраструктура:

- `backend/Dockerfile`
- `docker-compose.yml`
- `backend/.env.example`
- `backend/README.md`

Проверки:

- `npm run build` для backend: успешно.
- `npm run typecheck` для backend: успешно.
- `npm audit --audit-level=high` для backend: 0 vulnerabilities.

### 2026-05-02 - Frontend Foundation

Интерфейс Kimi Code CLI из `kimi/02.05/index.html` перенесён в отдельный React frontend.

Создан frontend:

- `frontend/package.json`
- `frontend/vite.config.ts`
- `frontend/src/App.tsx`
- `frontend/src/api.ts`
- `frontend/src/styles.css`
- `frontend/src/types.ts`
- `frontend/src/mockData.ts`

Добавлены экраны:

- Onboarding / Character Creation.
- Dashboard.
- Jobs.
- Shop / Inventory / Equipment.
- Cantina with Pazaak / Sabacc.
- PvP.
- Travel / Spaceport.
- Local Planet Chat.

Решения:

- Внешний Kaspersky script из HTML-прототипа Kimi не переносился.
- Frontend использует реальные backend endpoints, но имеет demo fallback, если backend не поднят.
- Telegram auth берётся из `window.Telegram.WebApp.initData`; для локальной разработки используется `VITE_DEV_TELEGRAM_ID`.

Проверки:

- `npm run build` для frontend: успешно.
- `npm audit --audit-level=high` для frontend: 0 vulnerabilities.
- Frontend dev server запущен на `http://127.0.0.1:5173`.

### 2026-05-02 - Local End-to-End Smoke

Поднят локальный dev-контур без Docker Desktop:

- Docker CLI установлен, но Docker Desktop Linux engine не был запущен.
- Системный PostgreSQL service `postgresql-x64-17` был запущен, но слушал порт `7492` и требовал неизвестный пароль.
- Для разработки поднят отдельный временный PostgreSQL cluster:
  - data dir: `C:\tmp\starwars-pgdata`
  - log: `C:\tmp\starwars-pg.log`
  - port: `55432`
  - user: `starwars`
  - auth: trust
  - database: `starwars_rpg`

Команды, использованные для временного dev-кластера:

```powershell
& 'C:\Program Files\PostgreSQL\bin\initdb.exe' -D 'C:\tmp\starwars-pgdata' -U starwars -A trust -E UTF8
& 'C:\Program Files\PostgreSQL\bin\pg_ctl.exe' -D 'C:\tmp\starwars-pgdata' -l 'C:\tmp\starwars-pg.log' -o '-p 55432' start
& 'C:\Program Files\PostgreSQL\bin\createdb.exe' -h localhost -p 55432 -U starwars starwars_rpg
& 'C:\Program Files\PostgreSQL\bin\psql.exe' -h localhost -p 55432 -U starwars -d starwars_rpg -f backend\db\schema.sql
& 'C:\Program Files\PostgreSQL\bin\psql.exe' -h localhost -p 55432 -U starwars -d starwars_rpg -f backend\db\seed.sql
```

Добавлен backend health endpoint:

- `GET /api/health`
- проверяет database readiness через `select 1`

Исправлена NestJS runtime dependency issue:

- `JobsModule`, `ShopModule`, `TravelModule`, `CombatModule`, `MinigamesModule`, `ChatModule` теперь импортируют `CharactersModule`, потому что используют `CharactersService`.

Исправлена PvP SQL issue:

- прежний combatant query использовал aggregate/grouping вместе с `for update`;
- заменено на locked subquery + отдельные aggregate subqueries для equipped bonuses.

Smoke-сценарий прошёл:

- health check: ok;
- создание двух dev-персонажей: ok;
- jobs list: ok;
- job execution: ok;
- shop list: ok;
- buy item: ok;
- inventory list: ok;
- equip item: ok;
- PvP targets: ok;
- PvP attack + battle log: ok;
- travel to Nar Shaddaa: ok;
- Pazaak: ok;
- Sabacc: ok;
- local chat post/list: ok.

Фактический smoke result:

```json
{
  "jobs": 2,
  "jobCredits": 56,
  "bought": "Padded Flight Jacket",
  "inventory": 1,
  "equipped": true,
  "targets": 1,
  "combatWinner": "3",
  "stolen": 49,
  "travelTo": "Nar Shaddaa",
  "pazaak": "lose",
  "sabacc": "draw",
  "chatMessages": 1
}
```

Созданы локальные `.env` файлы:

- `backend/.env`
- `frontend/.env`

Текущие локальные URL:

- Backend: `http://127.0.0.1:3000/api`
- Health: `http://127.0.0.1:3000/api/health`
- Frontend: `http://127.0.0.1:5173`

### 2026-05-02 - Backend API Validation Pass

Добавлена декларативная DTO validation через Nest `ValidationPipe`:

- `transform: true`
- `whitelist: true`
- `forbidNonWhitelisted: true`

Добавлены DTO-классы:

- `CreateCharacterDto`
- `ExecuteJobDto`
- `BuyItemDto`
- `InventoryItemActionDto`
- `TravelDto`
- `AttackDto`
- `PazaakDto`
- `SabaccDto`
- `PostLocalMessageDto`

Уточнены auth/config ошибки:

- Telegram `initData` parser теперь возвращает конкретную причину отказа.
- Auth service показывает более явную причину `UnauthorizedException`.
- `DATABASE_URL` error теперь говорит, где его задать.

Проверки:

- `npm run build` backend: успешно.
- `npm run typecheck` backend: успешно.
- `npm audit --audit-level=high` backend: 0 vulnerabilities.
- `npm run build` frontend: успешно.
- API smoke после DTO validation: успешно.
- Негативная проверка validation: некорректный `jobId` и лишнее поле в `POST /api/jobs/execute` вернули `400 Bad Request`.

Фактический DTO smoke result:

```json
{
  "health": "ok",
  "jobCredits": 58,
  "bought": "Padded Flight Jacket",
  "equipped": true,
  "combatWinner": "5",
  "travelTo": "Nar Shaddaa",
  "pazaak": "win",
  "sabacc": "draw",
  "badRequestStatus": 400
}
```

### 2026-05-02 - API Response Contract Normalization

Нормализованы публичные response contracts backend API:

- внешний API теперь отдаёт `camelCase`;
- PostgreSQL schema и внутренние DB rows остаются `snake_case`;
- добавлен mapper layer: `backend/src/common/api-mappers.ts`;
- controllers теперь мапят DB rows перед ответом frontend.

Покрытые response groups:

- auth user;
- character;
- planets;
- jobs;
- shop items;
- inventory items;
- shop buy response;
- inventory equip/use response;
- travel response;
- combat targets;
- combat logs;
- minigame character payload;
- local chat messages.

Frontend адаптирован под camelCase:

- `frontend/src/types.ts`;
- `frontend/src/mockData.ts`;
- screens and `App.tsx`.

Исправления, найденные smoke-проверкой:

- `POST /api/inventory/equip` больше не возвращает raw `is_equipped`;
- `POST /api/shop/buy` возвращает camelCase inventory payload;
- `POST /api/chat/local` теперь возвращает `characterName`, а не только raw inserted row.

Проверки:

- `npm run build` backend: успешно.
- `npm run typecheck` backend: успешно.
- `npm run build` frontend: успешно.
- API camelCase smoke: успешно.

Фактический contract smoke result:

```json
{
  "buyHasSnake": false,
  "buyEquipped": false,
  "equipHasSnake": false,
  "equipEquipped": true,
  "chatHasSnake": false,
  "chatCharacterName": "Contract Test"
}
```

### 2026-05-02 - Gameplay Rules Pass

Укреплены P0 gameplay formulas.

Добавлен общий модуль правил:

- `backend/src/common/game-rules.ts`

В него вынесены:

- starting stat limits;
- starting credits;
- max energy;
- energy regen interval;
- base HP and HP per Endurance;
- EXP per level;
- job luck bonus constants;
- PvP max rounds;
- PvP credit steal formula;
- stat bonus normalization.

Energy regeneration:

- Было: `energy_updated_at` обновлялся на `now()` даже если прошло меньше полного интервала восстановления, из-за чего частые запросы могли терять накопленное время.
- Стало: энергия восстанавливается только за полные интервалы, а `energy_updated_at` сдвигается на реально использованное число интервалов.
- Текущее правило: `+1 energy / 360 seconds`.

HP model:

- Passive HP regeneration не добавлялся.
- Текущая MVP-модель: HP восстанавливается через consumables.
- Consumable теперь обязан иметь usable effect: `hp` или `energy`.
- Consumable use clamp-ится через `least(max_hp/max_energy, current + bonus)`.

Item bonuses:

- Добавлена нормализация разрешённых stat bonus keys:
  - `attack`
  - `armor`
  - `strength`
  - `endurance`
  - `luck`
  - `agility`
  - `hp`
  - `energy`
- Combat теперь учитывает equipped bonuses:
  - attack bonus;
  - armor bonus;
  - strength bonus;
  - endurance bonus;
  - luck bonus;
  - agility bonus.

PvP rewards:

- Было: random steal `20-75`, независимо от экономики defender.
- Стало: steal = `10% defender credits`, clamped to `20-75`, and never more than defender has.
- При проигрыше attacker ничего не крадёт.

Проверки:

- `npm run build` backend: успешно.
- `npm run typecheck` backend: успешно.
- `npm run build` frontend: успешно.
- `npm audit --audit-level=high` backend: 0 vulnerabilities.
- `npm audit --audit-level=high` frontend: 0 vulnerabilities.
- Gameplay smoke: успешно.

Фактический gameplay smoke result:

```json
{
  "regenEnergy": 52,
  "maxEnergy": 100,
  "hpAfterConsumable": 95,
  "maxHp": 130,
  "equippedSlot": "armor",
  "stolenCredits": 75,
  "rounds": 1
}
```

### 2026-05-02 - Frontend Integration Polish Pass

Выполнен первый P1 pass по frontend UX-интеграции.

Добавлено:

- централизованный `busyAction` state в `frontend/src/App.tsx`;
- централизованный `error` state с видимым error panel;
- общий `runAction()` wrapper для API-действий;
- loading text и disabled states на кнопках:
  - create character;
  - jobs;
  - shop buy;
  - inventory equip/use;
  - cantina bets;
  - PvP attack;
  - travel;
  - chat send;
- boot loading panel при первичной синхронизации;
- Telegram `BackButton` integration для PvP и Chat screens;
- Telegram `MainButton` progress indicator while an API action is running;
- PixiJS-ready battle replay placeholder in PvP screen.

Файлы:

- `frontend/src/App.tsx`
- `frontend/src/api.ts`
- `frontend/src/styles.css`
- `frontend/src/screens/OnboardingScreen.tsx`
- `frontend/src/screens/JobsScreen.tsx`
- `frontend/src/screens/ShopScreen.tsx`
- `frontend/src/screens/CantinaScreen.tsx`
- `frontend/src/screens/PvPScreen.tsx`
- `frontend/src/screens/TravelScreen.tsx`
- `frontend/src/screens/ChatScreen.tsx`

Проверки:

- `npm run build` frontend: успешно.
- `npm run build` backend: успешно.
- `npm audit --audit-level=high` frontend: 0 vulnerabilities.
- Frontend dev server responded with HTTP 200.
- Backend health responded with `status: ok`.

## Текущее Состояние

Проект имеет рабочие основы backend и frontend.

Frontend может открываться без backend в demo mode. После запуска PostgreSQL и NestJS backend он должен переключаться на реальные API.

## Следующие Шаги

### P0 - Поднять Полный Локальный Контур

Статус: выполнено 2026-05-02 через временный PostgreSQL cluster на `localhost:55432`.

Проверенный сценарий:

   - auth через dev header;
   - создание персонажа;
   - выполнение job;
   - покупка item;
   - equip item;
   - travel;
   - PvP attack;
   - Pazaak / Sabacc;
   - local chat.

### P0 - Укрепить Backend API

1. Добавить DTO validation через Nest pipes. Done 2026-05-02.
2. Нормализовать response contracts для frontend. Done 2026-05-02: public API uses `camelCase`.
3. Добавить health endpoint. Done: `GET /api/health`.
4. Добавить database readiness check. Done: `GET /api/health` выполняет `select 1`.
5. Добавить более явные ошибки для Telegram auth. Done 2026-05-02.

### P0 - Исправить Потенциальные Gameplay Gaps

1. Проверить energy regeneration на реальном времени. Done 2026-05-02.
2. Уточнить формулу level / exp. Done 2026-05-02: `1 + floor(exp / 1000)`.
3. Уточнить HP regeneration или medpac-only модель. Done 2026-05-02: consumable-only HP recovery for MVP.
4. Разделить item bonuses на attack / armor / stats. Done 2026-05-02.
5. Уточнить PvP награды и штрафы. Done 2026-05-02: 10% defender credits, clamped `20-75`.

### P1 - Frontend Integration Polish

1. Добавить loading states на все API-действия. Done 2026-05-02.
2. Добавить error states вместо только toast. Done 2026-05-02.
3. Добавить Telegram MainButton / BackButton integration. Done 2026-05-02 basic integration.
4. Проверить mobile viewport внутри Telegram.
5. Подготовить PixiJS placeholder под battle replay. Done 2026-05-02.

### P1 - Tests

1. Unit tests для Telegram initData validation.
2. Unit tests для jobs reward calculation.
3. Unit tests для combat resolver.
4. Unit tests для minigames.
5. API smoke tests для основных endpoints.

### P1 - Interactive Cantina Pass

Status: completed 2026-05-02.

Implemented:

- Pazaak now supports a live table flow: `start`, `draw`, `stand`.
- Sabacc now supports a live Kessel-style table flow: `start`, `drawSand`, `drawBlood`, `stand`.
- Added simple NPC dealer AI:
  - Pazaak dealer draws toward 17/20 and reacts to player score.
  - Sabacc dealer replaces either the Sand or Blood card to reduce the hand difference.
- Bets are locked on hand start and paid out server-side on finish.
- Frontend Cantina screen now has real-time controls and table logs.

Correction 2026-05-02:

- Reworked Sabacc from the incorrect "sum many signed cards to 0" model to a Kessel pair model from the project notes.
- A Sabacc hand now has one Sand card and one Blood card.
- The score is the absolute difference between Sand and Blood values.
- Drawing replaces the selected side of the hand, instead of adding unlimited cards.
- Added MVP special cards: Sylop copies the opposite card value, Impostor resolves to a random 1-6 value.

Verification:

```powershell
cd backend
npm.cmd run build
npm.cmd run typecheck

cd ../frontend
npm.cmd run build
```

### P1 - Frontend Localization Pass

Status: completed 2026-05-02.

Implemented:

- Added frontend i18n provider with `en` / `ru` dictionaries.
- Added language toggle in the app header.
- Saved selected language in `localStorage`.
- Translated main UI screens: onboarding, dashboard, jobs, market, cantina, PvP, travel, chat.
- Backend API contracts and gameplay calculations were not changed.

Note:

- Dynamic content from seed data, such as job names, item names and planet names, is still stored in English and should be localized in a later content/data pass.

### P1 - Full Russian Localization Pass

Status: completed 2026-05-02.

Implemented:

- Russian-localized seed content for planets, jobs and items.
- Russian fallback/mock data for offline demo mode.
- Russian backend gameplay errors for character creation, jobs, shop, travel, combat, chat and minigames.
- Russian minigame table logs for Pazaak/Sabacc.
- Russian frontend labels for item types, stat bonuses, PvP actions and Sabacc special card labels.
- Seed idempotency cleanup for duplicated `jobs` and `items` rows, since those tables currently have no unique constraints.

Applied locally:

```powershell
& 'C:\Program Files\PostgreSQL\bin\psql.exe' 'postgres://starwars@localhost:55432/starwars_rpg' -f 'backend/db/seed.sql'
```

Verification:

```powershell
cd frontend
npm.cmd run build

cd ../backend
npm.cmd run build
```

### P1 - Kimi Pazaak UI Integration

Status: completed 2026-05-03.

Source:

- `kimi/sw-rpg-prototype-3.html`

Implemented:

- Updated the React Cantina Pazaak view to match the newer Kimi prototype direction.
- Added Pazaak scorebar with player/dealer avatars and score diamonds.
- Added 3x3 Pazaak board slots with styled card components.
- Added visual side deck and side-card slots as a frontend placeholder.
- Kept existing backend contract: Pazaak still uses `start`, `draw`, `stand`.
- Sabacc layout and mechanics were left intact.

Verification:

```powershell
cd frontend
npm.cmd run build

cd ../backend
npm.cmd run build
```

Verification:

```powershell
cd frontend
npm.cmd run build

cd ../backend
npm.cmd run build
```

### P2 - Product Content

1. Расширить список планет.
2. Расширить jobs per planet.
3. Добавить больше items.
4. Добавить Pazaak side deck.
5. Уточнить Sabacc variant rules.

## Открытые Риски

- Docker Desktop engine не был запущен, поэтому `docker compose up` ещё не проверен end-to-end.
- Frontend пока не проверялся в реальном Telegram Mini App контейнере.
- PvP battle log готов для визуализации, но PixiJS replay ещё не реализован.
- Pazaak/Sabacc сейчас являются MVP-версиями, не полной симуляцией всех правил из документов.
- Нет автоматических тестов.

## Команды Проверки

### 2026-05-03 - Pazaak Side Hand

- Добавлена серверная механика боковой руки Pazaak: перед новой партией выдаются 4 случайные карты из side deck.
- Добавлено действие `playSide` с `sideCardIndex`: выбранная боковая карта удаляется из руки и кладётся на стол игрока.
- Ответ minigame теперь возвращает `pazaakSideHand` и `pazaakPlayedSideCards`.
- На frontend боковые карты стали кликабельными, а карта на столе получает короткую анимацию выкладки.
- Проверено через `npm run build` для backend и frontend, а также живым запросом к `/api/minigames/pazaak`.

### 2026-05-03 - Pazaak Round System

- Перечитаны локальные правила Pazaak: матч выигрывается после 3 побед в раундах, а 4 карты руки выбираются из боковой колоды на матч и не пополняются между раундами.
- Backend Pazaak теперь ведёт `pazaakRound` и `pazaakRoundWins`.
- Завершение раунда больше не завершает матч, если никто не набрал 3 победы: стол сбрасывается, начинается следующий раунд, ставка остаётся в матче.
- Боковая рука сохраняется между раундами, сыгранные боковые карты не возвращаются.
- Frontend показывает текущий раунд и счёт раундов игрока/дилера.
- Проверено через `npm run build` для backend/frontend и живой сценарий `start -> stand`.

### 2026-05-03 - Sabacc Rule Pass

- Sabacc приведён ближе к Kessel-варианту из локальных правил: у игрока и дилера по одной карте Песка и Крови, цель — минимальная разница, идеал `0`.
- Добавлен раунд обменов: до трёх замен перед вскрытием, игрок может заменить Песок/Кровь или спасовать.
- Дилер получил простой AI: заменяет карту, если это улучшает разницу, и пасует при сильной руке.
- Силоп копирует значение второй карты; двойной Силоп считается лучшей рукой.
- Мошенник теперь раскрывается только при финале: бросаются две кости, выбирается лучшее значение для руки.
- Frontend показывает номер обмена `1/3`, состояние паса и нераскрытого Мошенника как `?`.
- Проверено через `npm run build` для backend/frontend и живой сценарий Sabacc `start -> drawSand -> drawBlood -> stand`.

### 2026-05-03 - Pazaak Bust Save

- Исправлено правило Pazaak: если игрок после взятия карты уходит выше 20, раунд больше не проигрывается автоматически.
- Backend ставит `pazaakAwaitingBustSave=true` и возвращает активный матч, чтобы игрок мог сыграть боковую карту последним шансом.
- После выкладки боковой карты раунд снова проверяется обычными условиями.
- Frontend показывает предупреждение о переборе и последнем шансе.
- Проверено через `npm run build` для backend/frontend.

### 2026-05-03 - Landscape Hub UI

- Интегрирован новый Kimi-прототип `kimi/sci-fi-rpg-hub.html` как React shell для основного приложения.
- Главный экран после создания персонажа теперь landscape sci-fi hub: карта с интерактивными иконками, верхняя панель персонажа, правая панель ресурсов, нижний чат и список игроков.
- Старые рабочие экраны сохранены и открываются в голографическом modal overlay поверх карты.
- Карта ведёт в реальные экраны `jobs`, `cantina`, `shop`, `pvp`, `travel`, `chat`; backend API и игровые механики не менялись.
- Нижний чат подключён к реальному `sendChat`, а данные персонажа/планеты/ресурсов берутся из текущего состояния приложения.
- Проверено через `npm run build` для frontend/backend.

### 2026-05-03 - Landscape Modal Fit

- Исправлена проблема, когда детали карточных экранов не помещались в landscape-модалку.
- Modal overlay теперь использует почти весь viewport, без больших верхних/нижних отступов.
- Для экранов до `620px` высотой добавлен compact mode: уменьшены шапка, tabs, кнопки, карточки и панели.
- Pazaak board в landscape compact показывает 9 слотов в один ряд вместо высокой сетки 3x3.
- Проверено через `frontend npm run build`.

### 2026-05-03 - Pazaak Dedicated UI

- Интегрирован отдельный Kimi-прототип `kimi/pazaak.html` в текущий React `CantinaScreen`.
- Pazaak получил собственный горизонтальный игровой стол: счёт и победы сверху, два стола 3x3 рядом, side deck и действия снизу.
- Нижняя отдельная панель соперника больше не дублируется для Pazaak; лог последних действий показывается внутри Pazaak-стола.
- Существующая backend-механика Pazaak не менялась.
- Проверено через `frontend npm run build`.

### 2026-05-03 - Cantina Lobby Flow

- Кантину переведено на многошаговый сценарий: lobby -> подготовка -> выбор ставки -> подбор соперника -> игровой стол.
- При входе в кантину игрок сначала выбирает Pazaak или Sabacc.
- Перед стартом показывается подготовка колоды/руки и кнопка перехода к ставке.
- Выбор ставки вынесен в отдельную панель.
- После ставки показывается короткий экран подбора соперника, затем вызывается реальный backend `start`.
- Проверено через `npm run build` для frontend/backend.

### 2026-05-03 - Cantina UX Controls

- Добавлена ставка `0` для игры без ставки, backend теперь принимает `bet=0`.
- Добавлен ввод своей ставки в меню ставки.
- В подготовке Pazaak добавлена кнопка просмотра боковой колоды.
- Убрано всплывающее сообщение `Партия идёт` для активных ходов; toast остаётся для финального результата.
- Во время партии переключение между Pazaak/Sabacc заменено locked strip с названием текущей игры.
- Добавлен frontend-таймер хода на 45 секунд, сбрасываемый при изменении состояния партии.
- Проверено через `npm run build` для frontend/backend.

### 2026-05-03 - Sabacc Dedicated UI

- Интегрирован Kimi-прототип `kimi/sabacc.html` как отдельный React-интерфейс Sabacc в `CantinaScreen`.
- Sabacc теперь отображает верхнюю зону игроков с фишками, round/turn/phase/timer, стол с картами Sand/Blood, diff target `0`, silver Shift Tokens и нижний action log.
- Кнопки Sabacc подключены к существующим действиям `drawSand`, `drawBlood`, `stand`.
- Дилерские карты скрыты до финала партии; Impostor/Sylop отображаются отдельными стилями.
- Backend-механика Sabacc не менялась.
- Проверено через `npm run build` для frontend/backend.

### 2026-05-03 - Pazaak Deck Builder UI

- Вместо простого просмотра колоды перенесён полноценный интерфейс конструктора из `kimi/pazaak.html`.
- Экран колоды Pazaak теперь показывает доступные карты слева, выбранную колоду из 10 слотов справа, счётчик `0/10`, кнопки сохранить/очистить.
- Добавлены визуальные special cards: `+/-1`, `+/-2`, `+/-3`, `2&4`, `3&6`, `0`.
- Пока это frontend deck builder state; backend-сохранение колоды ещё не подключено.
- Проверено через `npm run build` для frontend/backend.

### 2026-05-03 - Audio Pack Preparation

- Из `kimi` перенесены звуковые материалы планирования:
  - `frontend/public/audio/audio-manifest.json`
  - `frontend/public/audio/sound-prompts.md`
  - `frontend/public/audio/audio-preview.html`
  - `frontend/public/audio/audio-integration.md`
- Добавлен frontend audio service `frontend/src/audio.ts`.
- Звуковые события подключены к ключевым действиям: навигация, ошибки, jobs, shop, equip, travel, chat, Pazaak и Sabacc.
- Реальные `.ogg/.mp3` ещё не сгенерированы; приложение молча пропускает отсутствующие файлы и начнёт играть их после добавления в `public/audio/sfx` и `public/audio/ambience`.
- Добавлен Web Audio fallback synth: пока файлов нет, игра воспроизводит простые тестовые sci-fi сигналы для проверки аудио-событий.
- Backend/API/gameplay не менялись.

### 2026-05-03 - Sabacc Three-Round Match

- Sabacc переведён с одной раздачи на матч из 3 раундов.
- Каждый раунд сохраняет Kessel-логику: до трёх обменов, затем вскрытие и очко за победу в раунде.
- После третьего раунда матч завершается по счёту раундов; при равном счёте возвращается ничья.
- Ответ backend теперь отдаёт `sabaccRound`, `sabaccMaxRounds` и `sabaccRoundWins`.
- Frontend показывает `ROUND X / 3` и реальные точки побед игрока/дилера.

### 2026-05-03 - Sabacc Stock and Shift Tokens

- Добавлена backend-механика Sabacc stock:
  - игрок и дилер начинают матч с `8` stock;
  - проигравший раунд платит `1-3` stock в банк в зависимости от слабости руки;
  - stock и pot возвращаются в API как `sabaccPlayerStock`, `sabaccNpcStock`, `sabaccStockPot`.
- Добавлены одноразовые Shift Tokens на матч:
  - `freeDraw`: бесплатная замена Sand/Blood без траты обмена;
  - `taxOpponent`: дилер сразу платит `1` stock в банк;
  - `refundChip`: игрок возвращает `1` stock из банка.
- Sabacc DTO и API теперь принимают `action=useShiftToken`, `shiftToken` и опциональный `suit`.
- Frontend Shift Tokens больше не декоративные: кнопки вызывают backend, блокируются после использования и проигрывают звук token use.
- Верхняя панель Sabacc показывает реальный stock игрока/дилера и stock pot.

### 2026-05-06 - Docker / WSL Dev Контур

- `docker-compose.yml` приведён к полноценному dev-контуру:
  - PostgreSQL 17 на `5432`;
  - NestJS backend на `3000`;
  - Vite frontend на `5173`;
  - healthchecks для PostgreSQL и backend;
  - отдельные Docker volumes для `backend_node_modules` и `frontend_node_modules`;
  - bind mounts для backend/frontend исходников.
- Добавлены `.dockerignore` для backend и frontend:
  - исключаются `node_modules`, `dist`, `.env`, временные логи и `npm-debug.log*`.
- Добавлена инструкция запуска из WSL: `docs/docker-wsl.md`.
- Проверки:
  - `docker compose config`: успешно;
  - `docker compose ps`: PostgreSQL и backend healthy, frontend поднят;
  - `curl http://127.0.0.1:3000/api/health`: `status=ok`, `database=ok`.

### 2026-05-06 - Pazaak Deck Builder / Visual Parity

- Внешний вид боковой колоды и карт Pazaak приведён к стилю из `pazaak.html`.
- На экране подготовки отображается именно собранная игроком боковая колода, а не статичная демонстрационная рука.
- Собранная боковая колода сохраняется в `localStorage` под ключом `swrpg:pazaakDeck`, поэтому игроку не нужно пересобирать её при каждом входе в кантину.
- Визуальные карты поддерживают положительные, отрицательные и special-значения (`+/-`, `2&4`, `3&6`, `0`) на уровне frontend deck builder.

### 2026-05-06 - Pazaak Gameplay Rules

- Pazaak приведён ближе к правилам из документации:
  - в начале хода игрок получает карту из основной колоды;
  - после основной карты можно сыграть максимум одну боковую карту за ход;
  - `Закончить ход` и `Пас` разделены на разные действия;
  - `Закончить ход` передаёт ход дальше и в следующем ходе снова выдаётся основная карта;
  - `Пас` фиксирует сумму игрока до конца раунда, после него карты на стол игрока больше не кладутся;
  - при ровно `20` игрок автоматически пасует;
  - при переборе игрок получает окно на спасение боковой картой;
  - если спасти перебор не удалось, раунд завершается.
- Frontend-автодобор удалён: повторные `draw` из браузера больше не отправляются.
- Сервер сам выполняет автодобор основной карты при начале следующего хода, что убирает ошибку `Карта уже выложена. Заверши ход или сыграй боковую карту.`
- Backend API Pazaak расширен действием `nextRound`.
- После завершения раунда сервер возвращает `pazaakRoundPending=true`:
  - финальный стол и лог остаются на экране;
  - обычные действия блокируются;
  - UI показывает кнопку `Следующий раунд`;
  - новый раунд начинается только после `action=nextRound`.
- Добавлен простой ИИ дилера:
  - у дилера есть собственная боковая рука;
  - дилер может сыграть минусовую карту для спасения перебора;
  - дилер может сыграть плюсовую карту, чтобы догнать игрока или приблизиться к `20`;
  - дилер пасует на хорошей сумме.
- Проверки:
  - `backend npm run build`: успешно;
  - `frontend npm run build`: успешно;
  - API-прогон против ИИ: матч доходит до нескольких раундов, дилер выкладывает боковые карты;
  - API-прогон PvP: матч доходит до нескольких раундов, очки раундов сохраняются;
  - API-прогон `pazaakRoundPending`: финальный стол сохраняется до `nextRound`.

### 2026-05-06 - Pazaak Opponent Modes / Matchmaking

- В кантине добавлен выбор режима Pazaak:
  - игра против ИИ/дилера;
  - игра против реального игрока.
- DTO/API принимает `opponentMode: npc | player`.
- Исправлен рассинхрон контракта, из-за которого backend возвращал `property opponentMode should not exist`.
- PvP-матчмейкинг больше не должен немедленно подкидывать игрока в случайную готовую игру:
  - первый игрок попадает в состояние ожидания;
  - второй игрок с той же ставкой присоединяется к ожидающему столу;
  - frontend показывает экран поиска игрока и таймер ожидания;
  - стол открывается после присоединения второго игрока.
- PvP Pazaak хранит состояние матча для двух игроков:
  - руки игроков;
  - боковые руки;
  - сыгранные боковые карты;
  - активный игрок;
  - счёт побед в раундах;
  - флаги паса, перебора и сыгранной боковой карты за ход.

### 2026-05-06 - API / Client Split and FastAPI Migration

- Проект разделён на два активных слоя:
  - `api/` - HTTP API на FastAPI/Python;
  - `frontend/` - React/Vite клиент.
- Добавлен новый FastAPI entrypoint:
  - `api/app/main.py`;
  - `api/requirements.txt`;
  - `api/.dockerignore`.
- FastAPI API сохраняет существующий клиентский контракт `/api/...`, чтобы `frontend/src/api.ts` продолжал работать без переписывания экранов.
- Реализованы маршруты:
  - `GET /api/health`;
  - `GET /api/auth/me`;
  - `GET /api/planets`;
  - `GET /api/characters/me`;
  - `POST /api/characters`;
  - `GET /api/jobs`;
  - `POST /api/jobs/execute`;
  - `GET /api/shop/items`;
  - `GET /api/inventory`;
  - `POST /api/shop/buy`;
  - `POST /api/inventory/equip`;
  - `POST /api/inventory/use`;
  - `POST /api/travel`;
  - `GET /api/combat/targets`;
  - `POST /api/combat/attack`;
  - `GET /api/combat/logs`;
  - `GET /api/chat/local`;
  - `POST /api/chat/local`;
  - `POST /api/minigames/pazaak`;
  - `POST /api/minigames/sabacc`.
- `docker-compose.yml` переключён с NestJS backend service на FastAPI service `api`:
  - контейнер `swrpg-api`;
  - внешний порт API остаётся `3000`;
  - frontend зависит от `api: service_healthy`;
  - Python dependencies хранятся в volume `api_venv`.
- Проверки:
  - `python -m py_compile api/app/main.py`: успешно;
  - локальная установка `api/requirements.txt`: успешно;
  - импорт `app.main.app`: успешно;
  - `docker compose config`: успешно.
- Полный Docker-прогон не выполнен, потому что Docker engine на машине не был запущен: `dockerDesktopLinuxEngine` не найден.

Backend:

```powershell
cd backend
npm run build
npm run typecheck
npm audit --audit-level=high
```

Frontend:

```powershell
cd frontend
npm run build
npm audit --audit-level=high
```

Docker config:

```powershell
docker compose config
```

## 2026-05-07: Project Testing Rule

- Добавлен корневой файл `AGENTS.md` с правилом проекта: после любых изменений в коде нужно запускать релевантную проверку перед передачей результата.
- Правило фиксирует минимальные проверки для frontend, API, Docker config и realtime/API proxy.
- Если проверку нельзя выполнить, это нужно явно указать в финальном ответе вместе с оставшимся риском.

## 2026-05-07: Pazaak PvP Auto-Pass Handoff Fix

- Исправлен edge-case PvP Pazaak: если активный игрок автоматически пасует при наборе ровно 20 очков, сервер больше не оставляет ход на этом игроке.
- Добавлен `advance_pazaak_pvp_after_auto_stand`, который передаёт ход сопернику или завершает раунд, если оба игрока уже закончили.
- Проверки:
  - `python -m py_compile api/app/main.py`: успешно;
  - изолированный сценарий внутри `api` container подтвердил передачу хода после авто-паса на 20;
  - `GET http://127.0.0.1:5173/api/health`: успешно.

## 2026-05-07: Pazaak Card Visual Sync

- Карточки Pazaak в текущем frontend приведены к визуальному шаблону из `kimi/sw-rpg-prototype-2(2).html`:
  - срезанные углы;
  - верхняя цветная плашка `+`, `-`, `±`, `★`;
  - крупное центральное значение;
  - нижний ярлык `SD` для боковых карт.
- Игровой стол, боковая рука и сборщик колоды теперь используют общий компонент карточки `pazaak-card`.
- Проверки:
  - `npm run build` во frontend: успешно;
  - `GET http://127.0.0.1:5173/`: успешно;
  - `GET http://127.0.0.1:5173/api/health`: успешно.

## 2026-05-07: Pazaak PvP Lobby

- Вместо слепого PvP-поиска добавлено лобби Pazaak:
  - кнопка `Бой с игроком` открывает список столов, ожидающих второго игрока;
  - игрок может присоединиться к открытому столу или создать свой;
  - созданный стол остаётся видимым в лобби как `Твой стол`;
  - при присоединении второго игрока Socket.IO переводит обоих за игровой стол.
- API:
  - добавлен `GET /api/minigames/pazaak/lobby`;
  - endpoint отдаёт ставку, ведущего игрока и заполненность стола.
- Проверки:
  - `npm run build` во frontend: успешно;
  - `python -m py_compile api/app/main.py`: успешно;
  - API-сценарий двумя dev-игроками подтвердил создание стола, отображение в лобби и присоединение второго игрока;
  - `GET http://127.0.0.1:5173/`: успешно;
  - `GET http://127.0.0.1:5173/api/health`: успешно.

## 2026-05-07: Pazaak Spectator Mode

- В PvP-лобби Pazaak теперь отображаются не только столы, ожидающие второго игрока, но и активные матчи.
- Добавлен режим зрителя:
  - кнопка `Смотреть` подключает персонажа к уже идущему матчу;
  - зритель видит обе доски, счёт раунда, лог и обновления через Socket.IO;
  - зритель не получает боковую руку, не может завершать ход, пасовать, играть боковые карты или переводить раунд;
  - со зрителя не списывается ставка, `creditDelta` для него равен `0`.
- API:
  - `GET /api/minigames/pazaak/lobby` дополнен состоянием стола (`waiting` / `active`), именем второго игрока, числом зрителей и флагами доступа;
  - добавлен `POST /api/minigames/pazaak/spectate/{host_character_id}`;
  - `pazaak:update` теперь отправляется и игрокам, и зрителям.
- Frontend:
  - PvP-лобби показывает активные матчи рядом с ожидающими столами;
  - игровой стол показывает статус `Режим зрителя`;
  - polling `status` отключён для зрителя, чтобы не обращаться к игровой сессии как к игроку.
- Проверки:
  - `python -m py_compile api/app/main.py`: успешно;
  - `npm run build` во frontend: успешно;
  - API-сценарий тремя dev-игроками подтвердил создание матча, отображение активного матча в лобби и подключение третьего персонажа как зрителя.

## 2026-05-07: Pazaak Match Finish / Surrender Flow

- После завершения PvP-матча Pazaak на столе показывается отдельная табличка результата:
  - победа;
  - поражение;
  - ничья;
  - сдача одного из игроков.
- Добавлена кнопка `Завершить матч`, которая закрывает завершённую партию.
- Для зрителя добавлена кнопка `Выйти из просмотра`; выход зрителя не меняет состояние матча.
- Закрытие окна кантинки крестиком во время активного PvP-матча больше не закрывает матч молча:
  - игрок видит предупреждение, что выход будет считаться сдачей и автоматическим поражением;
  - можно остаться в матче или выйти и сдаться.
- Добавлена серверная сдача PvP Pazaak:
  - `POST /api/minigames/pazaak/surrender`;
  - победителю выплачивается банк;
  - соперник и зрители получают Socket.IO-обновление с логом `Игрок X сдался. Победил игрок Y.`
- Добавлен выход зрителя:
  - `POST /api/minigames/pazaak/spectate/leave/{host_character_id}`.
- Проверки:
  - `python -m py_compile api/app/main.py`: успешно;
  - `npm run build` во frontend: успешно;
  - API-сценарий тремя dev-игроками подтвердил вход зрителя, выход зрителя и сдачу игрока с корректным `outcome=lose`, `pazaakWinnerId`, `pazaakForfeiterId` и логом.

## 2026-05-07: Pazaak Logs / Timer / Finish Layout

- PvP-логи Pazaak теперь используют имена персонажей вместо технических id:
  - вход второго игрока;
  - взятие карты;
  - перебор;
  - автоматический пас на 20;
  - пас / завершение хода;
  - выкладка боковой карты;
  - победа в раунде;
  - сдача и победитель матча.
- В ответ Pazaak добавлены `pazaakWinnerName` и `pazaakForfeiterName`, чтобы frontend мог показывать имена в табличке результата.
- Frontend-таймер хода теперь автоматически отправляет `endTurn`, когда время доходит до `0` и это ход текущего игрока.
- Исправлен layout завершённого Pazaak-матча: финальная табличка больше не накладывается на карты, на завершённом столе скрываются доска и нижняя рука.
- Проверки:
  - `python -m py_compile api/app/main.py`: успешно;
  - `npm run build` во frontend: успешно;
  - API-сценарий двумя dev-игроками подтвердил лог с именами (`LogHost сдался. Победил LogOpponent.`).

## 2026-05-07: Pazaak Gold Cards / Deck Tooltips

- Сборщик боковой колоды теперь передаёт выбранную колоду в API при старте Pazaak.
- Backend больше не раздаёт только базовые `+/-1..6`, если игрок собрал свою колоду: 4 карты руки выбираются из отправленной боковой колоды.
- Добавлена серверная механика золотых карт:
  - `±1..±6`: плюс-минус карта, сервер выбирает знак, который приближает сумму к 20 без перебора;
  - `2&4`: перевёртыш, меняет знак карт с номиналами 2 и 4 на столе игрока;
  - `3&6`: перевёртыш, меняет знак карт с номиналами 3 и 6;
  - `D`: дабл-карта, удваивает вклад последней числовой карты при подсчёте суммы.
- `sum_cards` теперь учитывает special-карты: перевёртыши имеют нулевой номинал, `D` добавляет значение последней числовой карты.
- В сборщике колоды при наведении на карту показывается описание эффекта; подсказки добавлены и для доступных карт, и для выбранной колоды.
- Проверки:
  - `python -m py_compile api/app/main.py`: успешно;
  - `npm run build` во frontend: успешно.
- Ограничение проверки: прямой импорт `app.main` внутри текущего контейнера через `python -` не видит зависимости `asyncpg/socketio`, поэтому микротест функций special-карт не был выполнен отдельным импортом.

## 2026-05-07: Pazaak Round Ready Sync / Spectator Join Log

- PvP Pazaak больше не запускает следующий раунд по кнопке одного игрока.
- После завершения раунда сервер хранит `pazaakRoundReadyByCharacter` для обоих игроков:
  - первый нажавший `Следующий раунд` помечается готовым;
  - стол остаётся в `pazaakRoundPending=true`;
  - новый раунд стартует только после подтверждения второго игрока.
- В ответ Pazaak добавлен `pazaakRoundReady`, чтобы frontend мог блокировать повторный клик и показывать `Ожидание соперника`.
- Уведомление о подключении зрителя теперь пишется в лог с ником и номером текущего раунда: `ReadyViewerA подключается к просмотру раунда 1.`
- Проверки:
  - `python -m py_compile api/app/main.py`: успешно;
  - `npm run build` во frontend: успешно;
  - API-сценарий двумя игроками подтвердил, что после первого `nextRound` раунд не стартует, а после второго стартует следующий раунд;
  - API-сценарий зрителя подтвердил лог подключения с ником.

## 2026-05-07: Pazaak Plus-Minus Card Choice

- Карты `±1..±6` отделены от золотых карт визуально:
  - в сборщике колоды, боковой руке и на столе они используют стиль перевёртыша из `kimi/sw-rpg-prototype-2(2).html`;
  - верхняя плашка стала сине-красной, с символом `±`, значение отображается как `±N`.
- Во время партии игрок больше не выкладывает `±` карту с автоматическим выбором знака.
- При клике на `±` карту в боковой руке открывается выбор `+N` или `-N`; выбранный знак уходит в API как `sideCardSign`.
- Backend Pazaak принимает `sideCardSign` для действия `playSide`:
  - без знака для `±` карты возвращается ошибка `Выбери знак для плюс-минус карты`;
  - NPC/legacy-путь сохраняет fallback с автоматическим выбором, чтобы старые состояния не ломались.
- Описания `±` карт в сборщике обновлены: теперь они говорят о ручном выборе знака перед выкладкой.
- Проверки:
  - `python -m py_compile api/app/main.py`;
  - `npm run build` во frontend;
  - API-сценарий с `sideDeck=[103]` для проверки ручного выбора `-3`.

## 2026-05-07: Pazaak Exit Warning / Plus-Minus Popover

- Выбор знака у `±` карты перенесён над картой, чтобы подсказка не налезала на лог и нижнюю границу стола.
- Предупреждение при закрытии активного Pazaak через крестик снова показывается не только в PvP, но и в партии против дилера.
- `POST /api/minigames/pazaak/surrender` теперь корректно завершает одиночный Pazaak поражением игрока, вместо ошибки `Сдаться можно только в PvP-матче`.
- Проверки:
  - `python -m py_compile api/app/main.py`;
  - `npm run build` во frontend;
  - API-сценарий одиночной сдачи Pazaak.

## 2026-05-07: Working Docs Sync For Pazaak

- Добавлена актуальная рабочая документация `docs/pazaak-working.md`.
- В документ занесены текущие реализованные правила Pazaak:
  - режимы `npc` и `player`;
  - боковая колода из `localStorage`;
  - ручной выбор знака для `±1..±6`;
  - поведение `endTurn` и `stand`;
  - авто-пас на 20;
  - отложенный переход к следующему раунду;
  - подтверждение следующего раунда обоими игроками в PvP;
  - PvP-лобби, зрители, Socket.IO-обновления;
  - предупреждение о сдаче при закрытии активной игры;
  - одиночная и PvP-сдача через `POST /api/minigames/pazaak/surrender`.
- В `AGENTS.md` добавлено правило: при изменениях Pazaak gameplay/API/UI обновлять `docs/pazaak-working.md` в тот же turn.
- `backend/README.md` обновлён как legacy-документ: актуальный backend теперь FastAPI в `api/`, а не NestJS в `backend/`.
- Проверки:
  - `python -m py_compile api/app/main.py`;
  - `npm run build` во frontend.

## 2026-05-06: Pazaak PvP Matchmaking And Socket.IO

- Добавлен realtime-канал Socket.IO:
  - backend: `python-socketio` поверх FastAPI ASGI;
  - frontend: `socket.io-client`;
  - Vite proxy прокидывает `/socket.io` в API service.
- `docker-compose.yml` теперь запускает API через `uvicorn app.main:asgi_app`, чтобы HTTP API и Socket.IO жили на одном порту `3000`.
- Pazaak PvP больше не создаёт две независимые партии:
  - первый игрок со ставкой попадает в очередь ожидания;
  - второй игрок с такой же ставкой присоединяется к той же серверной сессии;
  - одна сессия хранится под двумя `character_id`;
  - оба клиента получают индивидуальный `pazaak:update`.
- Для локального теста с коллегой dev-auth больше не обязан использовать один общий `VITE_DEV_TELEGRAM_ID`: браузер генерирует и сохраняет свой `swrpg:devTelegramId`, а конкретный id можно задать через `?devTelegramId=100002`.
- Проверки:
  - `python -m py_compile api/app/main.py`: успешно;
  - `npm run build` во frontend: успешно;
  - `docker compose config`: успешно;
  - `GET http://127.0.0.1:5173/api/health`: успешно;
  - `GET http://127.0.0.1:5173/socket.io/?EIO=4&transport=polling`: успешно;
  - ручная API-проверка двумя dev-игроками подтвердила матч по одинаковой ставке и передачу хода.

## Kimi Code CLI Зона Ответственности

Kimi используется только для внешнего вида frontend:

- visual hierarchy;
- screen layouts;
- UI polish;
- responsive mobile behavior;
- design tokens;
- motion;
- assets brief.

Kimi не должен менять:

- backend API contracts;
- PostgreSQL schema;
- gameplay calculations;
- Telegram auth logic;
- security model.

## 2026-05-07: Working Documentation And Pytest Rules

- В `AGENTS.md` добавлен раздел `Working Documentation`.
- Все изменения проекта теперь должны фиксироваться в `docs/development-log.md`.
- Запись в журнале должна кратко описывать изменение, затронутые файлы или области проекта и выполненную проверку.
- Если проверка не была выполнена, в журнале нужно указать блокер и оставшийся риск.
- Правила тестирования уточнены для pytest:
  - каждый тест должен использовать явный набор тестовых данных;
  - pytest должен проверять, что тестируемые методы приводят к эталонным ожидаемым значениям;
  - тесты, которые проверяют только отсутствие ошибки, допустимы только когда это и есть проверяемое поведение.
- Проверки:
  - код проекта не менялся;
  - автоматические проверки не запускались, потому что изменение затрагивает только рабочую документацию.

## 2026-05-07: Pazaak Rules Module And Pytest Coverage

- Чистая механика Pazaak вынесена из `api/app/main.py` в `api/app/pazaak_rules.py`, чтобы правила карт можно было тестировать без импорта FastAPI, Socket.IO и database pool.
- `api/app/main.py` теперь импортирует функции подсчёта и применения карт из нового rules-модуля без изменения внешнего API-контракта.
- Добавлены pytest-настройки `api/pytest.ini` и тесты `api/tests/test_pazaak_rules.py`.
- Покрыты явными эталонными сценариями:
  - нормализация боковой колоды;
  - подсчёт `D`;
  - игнорирование flip-карт при подсчёте;
  - ручные `plus`/`minus` значения для `±`;
  - legacy fallback для `±`;
  - эффекты `2&4` и `3&6`;
  - отображение labels для side/special-карт.
- `pytest==9.0.3` добавлен в `api/requirements.txt` как test dependency.
- Проверки:
  - `python -m py_compile api/app/main.py api/app/pazaak_rules.py`: успешно;
  - `python -m pytest api/tests/test_pazaak_rules.py`: 9 passed.

## 2026-05-07: Pazaak Stake Selection Does Not Auto-Start

- Исправлено поведение экрана ставки в Pazaak/Sabacc:
  - кнопки фиксированных сумм теперь только выбирают ставку, подсвечивают её и синхронизируют поле ввода;
  - партия больше не запускается по клику на сумму ставки;
  - запуск против ИИ остаётся за кнопкой `Играть`;
  - PvP после `Играть` открывает лобби, где матч стартует только через создание стола или вход в чужой стол.
- Затронутые области:
  - `frontend/src/screens/CantinaScreen.tsx`;
  - `docs/pazaak-working.md`.
- Проверки:
  - `npm run build` во frontend: успешно.

## 2026-05-07: Sabacc PvE / PvP / Spectators Pass

- Sabacc приведён в более цельное состояние:
  - добавлен `opponentMode: npc | player`;
  - PvE получил простой ИИ-дилер, который пасует на сильной руке и меняет карту только если обмен улучшает разницу;
  - добавлены PvP-столы по ставке, присоединение второго игрока и активный ход;
  - добавлено Sabacc-лобби с ожидающими столами и активными матчами;
  - добавлены зрители активных Sabacc-матчей;
  - добавлены Socket.IO rooms и событие `sabacc:update`;
  - добавлены выход зрителя и surrender endpoint.
- Frontend:
  - экран ставки Sabacc получил выбор `Бой с ИИ` / `Бой с игроком`;
  - PvP-лобби переиспользуется для Pazaak и Sabacc;
  - зритель Sabacc видит обе руки и не может совершать игровые действия;
  - закрытие активного Sabacc-матча игроком проходит через предупреждение о сдаче.
- Чистые правила Sabacc вынесены в `api/app/sabacc_rules.py`.
- Добавлена рабочая документация `docs/sabacc-working.md`.
- Добавлены тесты `api/tests/test_sabacc_rules.py` для Sylop, Impostor, score/total и решения ИИ.
- Проверки:
  - `python -m py_compile api/app/main.py api/app/pazaak_rules.py api/app/sabacc_rules.py`: успешно;
  - `python -m pytest api/tests/test_pazaak_rules.py api/tests/test_sabacc_rules.py`: 13 passed;
  - `npm run build` во frontend: успешно;
  - `GET http://127.0.0.1:5173/api/health`: успешно;
  - `GET http://127.0.0.1:5173/socket.io/?EIO=4&transport=polling`: успешно.

## 2026-05-07: Sabacc Draw Choice / Stock / Round Transition

- Исправлена модель обмена карт Sabacc:
  - `drawSand` и `drawBlood` больше не заменяют карту мгновенно;
  - при нажатии на карту создаётся `sabaccPendingDraw` с новой картой;
  - игрок выбирает `keepDraw` или `takeDraw`;
  - stock-жетон тратится при взятии новой карты, даже если игрок оставляет старую;
  - `sabaccStockPot` увеличивается при каждом обмене игрока или ИИ.
- Добавлен переход между раундами:
  - после завершения раунда выставляется `sabaccRoundPending=true`;
  - в PvE следующий раунд запускается по `nextRound`;
  - в PvP следующий раунд стартует только после `nextRound` от обоих игроков.
- Frontend Sabacc:
  - обмен запускается кликом по самой карте `sand` / `blood`;
  - добавлен overlay выбора между текущей и новой картой;
  - действия блокируются, пока игрок не выбрал карту;
  - кнопка `Следующий раунд` показывается после завершения раунда;
  - таймер и фазовый статус остаются в верхнем блоке стола.
- `docs/sabacc-working.md` обновлён как рабочая документация Sabacc по аналогии с Pazaak.
- Проверки:
  - `python -m py_compile api/app/main.py api/app/sabacc_rules.py`: успешно;
  - `python -m pytest api/tests/test_pazaak_rules.py api/tests/test_sabacc_rules.py`: 13 passed;
  - `npm run build` во frontend: успешно;
  - `GET http://127.0.0.1:5173/api/health`: успешно;
  - `GET http://127.0.0.1:5173/socket.io/?EIO=4&transport=polling`: успешно.

## 2026-05-07: Sabacc Centered Card Choice Animation

- Переделан UI выбора карты Sabacc:
  - выбор старой/новой карты вынесен из нижней панели внутрь центрального overlay поверх игровой зоны;
  - если игрок меняет `blood`, overlay показывает две кровавые карты;
  - если игрок меняет `sand`, overlay показывает две песчаные карты;
  - карты выбора увеличены относительно обычных карт на столе;
  - добавлены плавное появление overlay и раздельное всплытие старой/новой карты;
  - overlay больше не обрезается нижней панелью стола.
- Затронутые области:
  - `frontend/src/screens/CantinaScreen.tsx`;
  - `frontend/src/styles.css`;
  - `docs/sabacc-working.md`.
- Проверки:
  - `npm run build` во frontend: успешно.

## 2026-05-07: Sabacc Round Result Banner

- После завершения раунда Sabacc и до перехода по `Следующий раунд` на столе показывается крупная надпись:
  - `Вы победили раунд`;
  - `Вы проиграли раунд`;
  - `Раунд завершён ничьей`.
- Баннер использует счёт текущей перспективы игрока: меньшая разница побеждает.
- Для победы, поражения и ничьей добавлены разные подсветки.
- Затронутые области:
  - `frontend/src/screens/CantinaScreen.tsx`;
  - `frontend/src/styles.css`;
  - `docs/sabacc-working.md`.
- Проверки:
  - `npm run build` во frontend: успешно.

## 2026-05-07: Sabacc Finished Match Layout

- Исправлен layout завершённого Sabacc-матча:
  - финальная панель больше не накладывается на игровой стол;
  - верхняя панель, стол и нижние действия скрываются в состоянии `finished`;
  - добавлен отдельный класс `sabacc-finish-panel` вместо переиспользования Pazaak-панели.
- Затронутые области:
  - `frontend/src/screens/CantinaScreen.tsx`;
  - `frontend/src/styles.css`;
  - `docs/sabacc-working.md`.
- Проверки:
  - `npm run build` во frontend: успешно.

## 2026-05-07: Sabacc PvP Turn Refresh

- Исправлена ситуация, когда у второго игрока в PvP Sabacc мог остаться заблокированным выбор карт после хода оппонента, если клиент пропустил realtime-обновление.
- Frontend теперь делает тихий `status` refresh для активного PvP Sabacc без включения глобального `busyAction`.
- Кнопки завершения матчей разделены: Pazaak вызывает завершение Pazaak, Sabacc вызывает завершение Sabacc.
- Затронутые области:
  - `frontend/src/App.tsx`;
  - `frontend/src/screens/CantinaScreen.tsx`;
  - `docs/sabacc-working.md`.
- Проверки:
  - `npm run build` во frontend: успешно;
  - PvP Sabacc API-сценарий через `POST /api/minigames/sabacc`: после `drawSand` + `takeDraw` у второго игрока `sabaccIsMyTurn=true`, `sabaccPlayerStock=8`, `sabaccPendingDraw=null`;
  - `GET http://127.0.0.1:5173/api/health`: успешно;
  - `GET http://127.0.0.1:5173/socket.io/?EIO=4&transport=polling`: успешно.

## 2026-05-07: Sabacc Spectator Finish And Shift Localization

- Исправлено поведение зрителя Sabacc: при завершении PvP-матча зритель автоматически возвращается в PvP-лобби, вместо продолжения просмотра закрытого стола.
- Русифицированы подписи Shift-карт в Sabacc UI:
  - `Free Draw` -> `Свободный обмен`;
  - `Tax Opponent` -> `Налог сопернику`;
  - `Refund Chip` -> `Возврат жетона`;
  - заголовок блока `Shift` -> `Сдвиг`.
- Затронутые области:
  - `frontend/src/screens/CantinaScreen.tsx`;
  - `docs/sabacc-working.md`.
- Проверки:
  - `npm run build` во frontend: успешно.

## 2026-05-07: Sabacc Equal Difference Tie Breaker

- Исправлен расчёт итога раунда Sabacc при равной разнице карт.
- Теперь победитель определяется так:
  - сначала меньшая разница;
  - при равной разнице меньшая сумма карт;
  - ничья только при равной разнице и равной сумме.
- Кейс `1/1` против `2/2` теперь считается победой руки `1/1`, а не ничьей.
- Frontend-баннер результата раунда использует тот же tie-breaker, что сервер.
- Затронутые области:
  - `api/app/sabacc_rules.py`;
  - `api/app/main.py`;
  - `api/tests/test_sabacc_rules.py`;
  - `frontend/src/screens/CantinaScreen.tsx`;
  - `docs/sabacc-working.md`.
- Проверки:
  - `python -m py_compile api/app/main.py api/app/sabacc_rules.py`: успешно;
  - `python -m pytest api/tests/test_sabacc_rules.py`: 5 passed;
  - `npm run build` во frontend: успешно;
  - `docker compose restart api`: успешно;
  - `GET http://127.0.0.1:5173/api/health`: успешно;
  - `GET http://127.0.0.1:5173/socket.io/?EIO=4&transport=polling`: успешно.

## 2026-05-07: Sabacc Spectator Round Winner Text

- Исправлен баннер результата раунда Sabacc для зрителей:
  - вместо `Вы победили раунд` / `Вы проиграли раунд` зритель видит `Раунд выиграл <имя>`;
  - при полной ничьей остаётся `Раунд завершён ничьей`.
- API Sabacc теперь отдаёт `sabaccPlayerName` и `sabaccNpcName` для текущей перспективы/зрителя.
- Подписи игроков на Sabacc-столе используют эти имена, поэтому в режиме зрителя слева больше не пишется `Ты`.
- Затронутые области:
  - `api/app/main.py`;
  - `frontend/src/types.ts`;
  - `frontend/src/screens/CantinaScreen.tsx`;
  - `docs/sabacc-working.md`.
- Проверки:
  - `python -m py_compile api/app/main.py`: успешно;
  - `npm run build` во frontend: успешно;
  - `docker compose restart api`: успешно;
  - `GET http://127.0.0.1:5173/api/health`: успешно;
  - `GET http://127.0.0.1:5173/socket.io/?EIO=4&transport=polling`: успешно.

## 2026-05-07: Frontend API Origin For LAN Testing

- Исправлена dev-конфигурация frontend API origin:
  - `frontend/.env` и `frontend/.env.example` теперь используют `VITE_API_BASE_URL=/api`;
  - браузеры на других компьютерах больше не пытаются обращаться к `http://localhost:3000/api`, который указывает на их локальную машину и ломает CORS/fetch.
- Frontend dev server перезапущен на `0.0.0.0:5173`.
- Затронутые области:
  - `frontend/.env`;
  - `frontend/.env.example`;
  - dev server runtime.
- Проверки:
  - `npm run build` во frontend: успешно;
  - `GET http://192.168.1.7:5173/api/health`: успешно;
  - served `frontend/src/api.ts` не содержит `localhost:3000`;
  - `GET http://192.168.1.7:5173/socket.io/?EIO=4&transport=polling`: успешно.

## 2026-05-08: Sabacc Visible Discard Decks

- Изменена механика обмена карт Sabacc:
  - добавлены открытые стопки сброса `sand` и `blood`;
  - закрытая колода стоит 1 жёлтый жетон;
  - верхняя открытая карта сброса берётся бесплатно;
  - при взятии новой карты старая карта игрока становится верхом сброса;
  - если игрок отказался от закрытой карты, вытянутая карта становится верхом сброса.
- API Sabacc расширен действиями `drawSandDiscard` и `drawBloodDiscard`.
- Ответ Sabacc теперь содержит `sabaccDiscards` с открытыми картами сброса.
- UI Sabacc перенёс выбор карт в центр стола:
  - для каждой масти показана закрытая колода и открытая карта сброса;
  - клики по картам в руке больше не запускают обмен.
- Добавлены тесты поведения открытого сброса.
- Затронутые области:
  - `api/app/main.py`;
  - `api/tests/test_sabacc_discards.py`;
  - `frontend/src/types.ts`;
  - `frontend/src/screens/CantinaScreen.tsx`;
  - `frontend/src/styles.css`;
  - `docs/sabacc-working.md`.
- Проверки:
  - `python -m py_compile api/app/main.py api/app/sabacc_rules.py`: успешно;
  - `python -m pytest api/tests/test_sabacc_rules.py api/tests/test_sabacc_discards.py`: 8 passed;
  - `npm run build` во frontend: успешно;
  - frontend dev server перезапущен на `0.0.0.0:5173`;
  - `docker compose up -d postgres api`: успешно;
  - `GET http://127.0.0.1:5173/api/health`: успешно;
  - `GET http://127.0.0.1:5173/socket.io/?EIO=4&transport=polling`: успешно.

## 2026-05-08: Pazaak And Sabacc Surrender/Pass UX

- Добавлены PvP-уведомления о пасе:
  - Pazaak отдаёт `pazaakOpponentPassEvent` второй стороне после ручного или автоматического паса;
  - Sabacc отдаёт `sabaccOpponentPassEvent` второй стороне после паса;
  - frontend показывает всплывающее `<имя>: пас`, чтобы игрок не зависел от чтения лога.
- В активные матчи Pazaak и Sabacc добавлена кнопка `Сдаться`.
- Закрытие или перезагрузка вкладки во время активной партии Pazaak/Sabacc отправляет best-effort `keepalive` surrender-запрос, чтобы уход засчитывался поражением.
- Добавлен серверный fallback: если PvP-игрок потерял Socket.IO-соединение и не вернулся за 10 секунд, активный матч Pazaak/Sabacc завершается его сдачей.
- Затронутые области:
  - `api/app/main.py`;
  - `frontend/src/App.tsx`;
  - `frontend/src/api.ts`;
  - `frontend/src/types.ts`;
  - `frontend/src/screens/CantinaScreen.tsx`;
  - `frontend/src/styles.css`;
  - `docs/pazaak-working.md`;
  - `docs/sabacc-working.md`.
- Проверки:
  - `python -m py_compile api/app/main.py api/app/sabacc_rules.py`: успешно;
  - `python -m pytest api/tests/test_sabacc_rules.py api/tests/test_sabacc_discards.py`: 8 passed;
  - `npm run build` во frontend: успешно;
  - `docker compose up -d postgres api`: успешно;
  - `docker compose config --quiet`: успешно;
  - `docker compose restart api`: успешно;
  - `GET http://127.0.0.1:5173/api/health`: успешно;
  - `GET http://127.0.0.1:5173/socket.io/?EIO=4&transport=polling`: 200.

## 2026-05-08: Sabacc Stock Tax And Round Result Panel

- Изменена экономика Sabacc Kessel:
  - Shift Token теперь выдаются один раз на всю партию и не сбрасываются между PvP-раундами;
  - проигравший раунд платит stock-налог в общий банк, победитель жетоны напрямую не получает;
  - пара платит налог по своему номиналу, непарная рука платит разницу плюс штраф `2`;
  - если участник остаётся без stock-жетонов, Sabacc-матч завершается его поражением.
- API Sabacc отдаёт `sabaccRoundSettlement` с победителем раунда, налогом и stock до/после для UI.
- UI Sabacc показывает экран результата раунда с раскрытыми руками, stock-жетонами, налогом и анимацией движения жетонов к банку.
- Добавлены pytest-проверки расчёта налога Sabacc.
- Затронутые области:
  - `api/app/main.py`;
  - `api/app/sabacc_rules.py`;
  - `api/tests/test_sabacc_rules.py`;
  - `frontend/src/types.ts`;
  - `frontend/src/screens/CantinaScreen.tsx`;
  - `frontend/src/styles.css`;
  - `docs/sabacc-working.md`.
- Проверки:
  - `python -m py_compile api/app/main.py api/app/sabacc_rules.py`: успешно;
  - `python -m pytest api/tests/test_sabacc_rules.py api/tests/test_sabacc_discards.py`: 10 passed;
  - `npm run build` во frontend: успешно;
  - `docker compose config --quiet`: успешно;
  - `docker compose restart api`: успешно;
  - `GET http://127.0.0.1:5173/api/health`: успешно;
  - `GET http://127.0.0.1:5173/socket.io/?EIO=4&transport=polling`: 200.

## 2026-05-08: Sabacc Stock-Elimination Match Flow

- Sabacc больше не завершается автоматически после третьего раунда.
- Матч идёт до выбывания по stock-жетонам:
  - следующий раунд запускается после результата, если проигравшая сторона ещё имеет жетоны;
  - матч завершается, когда проигравшая сторона после налога остаётся без stock-жетонов.
- API Sabacc теперь отдаёт `sabaccMaxRounds=null` как сигнал отсутствия фиксированного лимита раундов.
- UI Sabacc показывает `ROUND N` вместо `ROUND N / 3`.
- Затронутые области:
  - `api/app/main.py`;
  - `frontend/src/types.ts`;
  - `frontend/src/screens/CantinaScreen.tsx`;
  - `docs/sabacc-working.md`.
- Проверки:
  - `python -m py_compile api/app/main.py api/app/sabacc_rules.py`: успешно;
  - `python -m pytest api/tests/test_sabacc_rules.py api/tests/test_sabacc_discards.py`: 10 passed;
  - `npm run build` во frontend: успешно;
  - `docker compose config --quiet`: успешно;
  - `docker compose restart api`: успешно;
  - `GET http://127.0.0.1:5173/api/health`: успешно;
  - `GET http://127.0.0.1:5173/socket.io/?EIO=4&transport=polling`: 200.

## 2026-05-08: Sabacc Outlaws-Style Tactics Pass

- Расширены Shift Token Sabacc:
  - добавлены `shieldTax`, `peekTop`, `rerollImpostor`;
  - все токены остаются ресурсом на матч и не сбрасываются между раундами.
- Добавлен `cheatSwap`: попытка мухлежа с риском поимки, штрафом stock-жетонами при провале и подменой худшей карты при успехе.
- В PvE добавлены профили дилера `cautious`, `aggressive`, `risky`, `cheater`; профиль влияет на пас, обмены и шанс мухлежа.
- Экран результата раунда теперь получает причины налога (`playerTaxReason` / `npcTaxReason`) и показывает их рядом со списанием.
- API Sabacc расширен полями `sabaccPeek`, `sabaccNpcProfile`, `sabaccCheatRisk`.
- Столы на 3-4 игрока не внедрены в этот проход: текущая архитектура Sabacc хранит 1v1-состояние (`player/npc` и два `sabaccPlayerIds`), поэтому мультистол вынесен в отдельный архитектурный этап.
- Затронутые области:
  - `api/app/main.py`;
  - `api/app/sabacc_rules.py`;
  - `api/tests/test_sabacc_rules.py`;
  - `frontend/src/types.ts`;
  - `frontend/src/screens/CantinaScreen.tsx`;
  - `frontend/src/styles.css`;
  - `docs/sabacc-working.md`.
- Проверки:
  - `python -m py_compile api/app/main.py api/app/sabacc_rules.py`: успешно;
  - `python -m pytest api/tests/test_sabacc_rules.py api/tests/test_sabacc_discards.py`: 11 passed;
  - `npm run build` во frontend: успешно;
  - `docker compose config --quiet`: успешно;
  - `docker compose restart api`: успешно;
  - frontend dev server перезапущен на `0.0.0.0:5173`;
  - `GET http://127.0.0.1:5173/`: 200;
  - `GET http://127.0.0.1:5173/api/health`: успешно;
  - `GET http://127.0.0.1:5173/socket.io/?EIO=4&transport=polling`: 200.

## 2026-05-08: Inventory Armor Slot Picker Visibility Fix

- Исправлена панель выбора экипировки:
  - клик по слоту `Броня` в разделе `Экипировка` открывает самостоятельную панель выбора доступной брони;
  - панель теперь рендерится под вкладками инвентаря и не зависит от активного раздела `Броня`;
  - из панели можно надеть доступный предмет, после чего слот обновляется на экипированную броню.
- Затронутые области:
  - `frontend/src/screens/InventoryScreen.tsx`;
  - `frontend/src/styles.css`;
  - `frontend/src/i18n.tsx`;
  - `docs/energy-inventory-working.md`;
  - `docs/development-log.md`.
- Проверки:
  - `npm run build` во frontend: успешно;
  - `python -m py_compile api/app/main.py api/app/energy_rules.py api/app/jobs_travel_rules.py`: успешно;
  - `python -m pytest api/tests/test_energy_rules.py api/tests/test_jobs_travel_rules.py`: 7 passed;
  - `docker compose config --quiet`: успешно;
  - `docker compose restart api`: успешно;
  - frontend dev server перезапущен на `0.0.0.0:5173`, `GET http://127.0.0.1:5173/`: 200;
  - `GET http://127.0.0.1:5173/api/health`: успешно;
  - `GET http://127.0.0.1:5173/socket.io/?EIO=4&transport=polling`: 200;
  - browser-use UI-проверка на `http://127.0.0.1:5173/?devTelegramId=599998` до и после рестарта frontend: клик по слоту `Броня` показал `Выбери броню`, доступную `Усиленная лётная куртка` и действие экипировки/снятия.

## 2026-05-08: Slot Picker Inventory List Styling

- Панель выбора предмета для слота экипировки приведена к виду обычного инвентарного списка:
  - вместо компактных строк используется тот же `Card` + `item-card` layout, что во вкладках `Оружие`, `Броня` и `Предметы`;
  - фильтр по слоту сохранён: слот брони показывает только броню, слот оружия только оружие, быстрый слот только расходники;
  - пустое состояние использует общий стиль `inventory-empty`.
- Затронутые области:
  - `frontend/src/screens/InventoryScreen.tsx`;
  - `frontend/src/styles.css`;
  - `docs/energy-inventory-working.md`;
  - `docs/development-log.md`.
- Проверки:
  - `npm run build` во frontend: успешно;
  - `GET http://127.0.0.1:5173/api/health`: успешно;
  - browser-use UI-проверка на `http://127.0.0.1:5173/?devTelegramId=599998`: клик по слоту `Броня` открыл панель `Выбери броню`, внутри есть одна строка `.item-card` с `Усиленная лётная куртка`, компактных `.equipment-picker-item` нет, оружие в панель не попало.

## 2026-05-08: Slot Picker Floating Popup

- Панель выбора слота теперь действительно всплывает от ячейки:
  - при клике по слоту рассчитывается позиция ячейки, и `.slot-picker-panel` открывается поверх инвентаря через `position: fixed`;
  - добавлен `.slot-picker-backdrop` для закрытия кликом снаружи;
  - внутри всплывашки сохранён вид обычного списка инвентаря и фильтр только по подходящим предметам.
- Затронутые области:
  - `frontend/src/screens/InventoryScreen.tsx`;
  - `frontend/src/styles.css`;
  - `docs/energy-inventory-working.md`;
  - `docs/development-log.md`.
- Проверки:
  - `npm run build` во frontend: успешно;
  - browser-use UI-проверка на `http://127.0.0.1:5173/?devTelegramId=599998`: клик по ячейке `Броня` открыл `.slot-picker-panel` с inline-координатами `left/top`, появилась `.slot-picker-backdrop`, внутри одна `.item-card` с `Усиленная лётная куртка`, оружие в список не попало, кнопка `Надеть` экипировала броню и закрыла всплывашку.

## 2026-05-08: Slot Picker As Inventory Panel

- Панель выбора слота приведена к виду основного инвентаря:
  - всплывашка теперь использует тот же каркас `hub-modal-overlay` / `hub-modal` / `hub-modal-header` / `hub-modal-body`;
  - внутри повторяются заголовок `Инвентарь`, счётчик слотов, ряд вкладок и обычные полноширинные строки предметов;
  - активна только вкладка подходящего типа, а остальные вкладки отключены;
  - клик по строке предмета выбирает его и закрывает панель, кнопка действия работает так же.
- Затронутые области:
  - `frontend/src/screens/InventoryScreen.tsx`;
  - `frontend/src/styles.css`;
  - `docs/energy-inventory-working.md`;
  - `docs/development-log.md`.
- Проверки:
  - `npm run build` во frontend: успешно;
  - browser-use UI-проверка на `http://127.0.0.1:5173/?devTelegramId=599998`: клик по слоту `Броня` открыл вторую панель с классами основного инвентаря, внутри 6 вкладок и одна `.item-card` с `Усиленная лётная куртка`, оружие в список не попало; клик по строке закрыл панель и применил действие, повторный клик по строке снова надел броню и закрыл панель.

## 2026-05-08: Slot Picker Context Menu

- Всплывающая панель слота больше не выглядит как полный инвентарь:
  - убраны заголовок `Инвентарь`, счётчик слотов и ряд общих вкладок;
  - шапка меню теперь называется по выбранному слоту, например `Броня`;
  - тело меню показывает подсказку и только предметы из инвентаря, подходящие для этого слота;
  - клик по строке предмета по-прежнему выбирает предмет и закрывает меню.
- Затронутые области:
  - `frontend/src/screens/InventoryScreen.tsx`;
  - `frontend/src/i18n.tsx`;
  - `frontend/src/styles.css`;
  - `docs/energy-inventory-working.md`;
  - `docs/development-log.md`.
- Проверки:
  - `npm run build` во frontend: успешно;
  - browser-use UI-проверка на `http://127.0.0.1:5173/?devTelegramId=599998`: клик по слоту `Броня` открыл `.slot-picker-overlay` без вкладок, внутри меню нет собственного заголовка `Инвентарь`, есть подсказка `Предметы из инвентаря, подходящие этому слоту.`, одна строка `Усиленная лётная куртка`, оружие не попало; клик по строке закрыл меню, повторная проверка снова надела броню и закрыла меню.

## 2026-05-08: Energy And Inventory Documentation Sync

- Синхронизирована документация по текущей системе энергии и инвентаря:
  - рабочий документ уточняет, что выбор экипировки открывает KOTOR-like меню слота, а не второй экран инвентаря;
  - интерфейсное ТЗ описывает раздельные `Рынок` / `Инвентарь`, KOTOR-like разделы, loadout, меню слота и стеки расходников;
  - серверное ТЗ описывает энергию `200`, восстановление за 4 часа, `quantity`, `equipped_slot`, стеки расходников и снятие экипировки;
  - общий RPG spec обновлён под отдельный инвентарь, стеки расходников и slot-specific equipment menus.
- Затронутые области:
  - `docs/energy-inventory-working.md`;
  - `docs/specs/interface_tz.md`;
  - `docs/specs/project_tz.md`;
  - `docs/specs/2026-05-02-star-wars-rpg-spec.md`;
  - `docs/development-log.md`.
- Проверки:
  - документация сверена с текущей реализацией меню слота и уже выполненной browser-use проверкой на `http://127.0.0.1:5173/?devTelegramId=599998`;
  - runtime-тесты не запускались, потому что изменение только документальное.

## 2026-05-08: PvP Lobby And Pass UX Polish

- Убран лог об успешном мухлеже Sabacc:
  - успешный `cheatSwap` игрока/дилера теперь не пишет видимую строку в общий лог;
  - провал мухлежа по-прежнему пишется и штрафует stock-жетонами.
- Pazaak теперь показывает количество карт у соперника рядом с именем.
- PvP-пас больше не дублируется глобальным toast:
  - Pazaak и Sabacc показывают локальную плашку `ПАС` на аватаре соперника;
  - плашка исчезает при переходе в следующий раунд, когда сервер сбрасывает stand-флаг.
- Разведены действия PvP-лобби:
  - `lobbyIntent=create` создаёт стол и не автоподключает к чужому столу с такой же ставкой;
  - `lobbyIntent=join` используется кнопкой входа в существующий стол.
- Ошибки API, включая нехватку кредитов, продолжают показываться как toast/error через общий `runAction`.
- Затронутые области:
  - `api/app/main.py`;
  - `frontend/src/App.tsx`;
  - `frontend/src/api.ts`;
  - `frontend/src/types.ts`;
  - `frontend/src/screens/CantinaScreen.tsx`;
  - `frontend/src/styles.css`;
  - `docs/pazaak-working.md`;
  - `docs/sabacc-working.md`.
- Проверки:
  - `python -m py_compile api/app/main.py api/app/sabacc_rules.py`: успешно;
  - `python -m pytest api/tests/test_sabacc_rules.py api/tests/test_sabacc_discards.py`: 11 passed;
  - `npm run build` во frontend: успешно;
  - `docker compose config --quiet`: успешно;
  - `docker compose restart api`: успешно;
  - frontend dev server перезапущен на `0.0.0.0:5173`;
  - `GET http://127.0.0.1:5173/`: 200;
  - `GET http://127.0.0.1:5173/api/health`: успешно;
  - `GET http://127.0.0.1:5173/socket.io/?EIO=4&transport=polling`: 200.

## 2026-06-10: Location Background Hub Maps

- Сгенерированы и подключены фоновые изображения для текущих локаций:
  - Татуин: пустынный космопорт;
  - Нар-Шаддаа: неоновый нижний город;
  - Корусант: светлый столичный мегаполис.
- Главная карта теперь выбирает фон и акцент по `planet.slug`, а миниатюра планеты в боковой панели использует тот же ассет.
- Кнопки активностей размещены поверх фоновой карты, с отдельными позициями для Татуина, Нар-Шаддаа и Корусанта.
- Затронутые области:
  - `frontend/public/locations/tatooine.png`;
  - `frontend/public/locations/nar-shaddaa.png`;
  - `frontend/public/locations/coruscant.png`;
  - `frontend/src/App.tsx`;
  - `frontend/src/styles.css`;
  - `docs/jobs-travel-working.md`;
  - `docs/development-log.md`.
- Проверки:
  - `npm run build` во frontend: успешно;
  - dev server поднят на `http://127.0.0.1:5173/`;
  - `GET http://127.0.0.1:5173/?devTelegramId=599998`: 200;
  - `GET` для `/locations/tatooine.png`, `/locations/nar-shaddaa.png`, `/locations/coruscant.png`: все ассеты отдаются с ожидаемыми размерами;
  - headless Chrome screenshot `location-hub-check.png`: карта Татуина визуально проверена, фон и кликабельные активности отображаются поверх изображения.

## 2026-06-10: Location Hub Overlay Cleanup

- Убран старый центральный синий hub-оверлей с кругом и пунктирными соединениями с фоновой карты локации.
- На карте остаются только фоновое изображение планеты и кликабельные активности.
- Затронутые области:
  - `frontend/src/styles.css`;
  - `docs/development-log.md`.
- Проверки:
  - `npm run build` во frontend: успешно.

## 2026-06-10: Git Workflow Documentation

- Добавлена документация о том, что проект теперь ведётся через Git:
  - основная ветка `main`;
  - удалённый репозиторий должен быть приватным;
  - локальные зависимости, сборки, `.env`, логи, кеши и `.agent` не попадают в историю;
  - перед коммитом нужно обновлять журнал разработки и запускать минимальную релевантную проверку.
- Затронутые области:
  - `docs/git-workflow.md`;
  - `docs/development-log.md`.
- Проверки:
  - runtime-тесты не запускались, потому что изменение документальное.

## 2026-06-10: Private GitHub Repository Connected

- Проект опубликован в приватный GitHub-репозиторий `Zaalar/star-wars-telegram-rpg`.
- Локальный remote `origin` подключён к `https://github.com/Zaalar/star-wars-telegram-rpg.git`.
- Ветка `main` настроена на отслеживание `origin/main`.
- Документация Git workflow обновлена точным URL репозитория.
- Затронутые области:
  - `docs/git-workflow.md`;
  - `docs/development-log.md`;
  - локальная Git-настройка remote `origin`.
- Проверки:
  - `gh repo create star-wars-telegram-rpg --private --source . --remote origin --push`: успешно;
  - `git push -u origin main`: выполнен в рамках создания репозитория;
  - runtime-тесты не запускались, потому что изменение относится к публикации репозитория и документации.
