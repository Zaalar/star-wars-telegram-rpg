# Docker Compose / WSL Dev Setup

Этот compose-файл поднимает полный dev-контур:

- PostgreSQL 17
- FastAPI API на `http://localhost:3000/api`
- Socket.IO realtime на `http://localhost:5173/socket.io` через Vite proxy
- Vite frontend на `http://localhost:5173`

## Запуск Из WSL

Перейди в проект через Linux path. Пример:

```bash
cd "/mnt/d/projects/star wars"
docker compose up --build
```

Если нужно запустить в фоне:

```bash
docker compose up --build -d
```

## Остановка

```bash
docker compose down
```

Остановить и удалить PostgreSQL volume, чтобы схема/seed применились с нуля:

```bash
docker compose down -v
```

## Проверка

```bash
curl http://localhost:3000/api/health
```

Ожидаемый ответ:

```json
{"status":"ok","database":"ok"}
```

Frontend:

```text
http://localhost:5173
```

Проверить итоговую конфигурацию compose:

```bash
docker compose config
```

Проверить контейнеры и healthchecks:

```bash
docker compose ps
```

Проверить Socket.IO handshake через frontend proxy:

```bash
curl "http://localhost:5173/socket.io/?EIO=4&transport=polling"
```

Для локального теста двух игроков можно открыть второй браузер или инкогнито. Dev-игрок сохраняется в `localStorage` как `swrpg:devTelegramId`; конкретный id можно задать так:

```text
http://localhost:5173/?devTelegramId=100002
```

## Telegram Bot Token

Для локальной разработки можно оставить token как `dev`.

Если хочешь передать реальный token:

```bash
TELEGRAM_BOT_TOKEN="123:abc" docker compose up --build
```

## Важные Детали

- `node_modules` внутри контейнеров вынесены в Docker volumes, чтобы не смешивать Windows/WSL зависимости.
- API и frontend используют bind mount, поэтому изменения кода подхватываются без пересборки image.
- Python-зависимости API хранятся в Docker volume `api_venv`.
- PostgreSQL seed выполняется только при первом создании volume `postgres_data`.
- Если локально уже заняты порты `3000`, `5173` или `5432`, сначала останови локальные API/frontend/postgres процессы.
