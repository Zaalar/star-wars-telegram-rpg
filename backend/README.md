# Legacy NestJS Backend

Этот каталог остался как исторический NestJS backend. Рабочий API проекта сейчас находится в `../api` и реализован на FastAPI.

## Актуальный Dev-Контур

- API: `../api/app/main.py`
- API зависимости: `../api/requirements.txt`
- Frontend: `../frontend`
- Docker/WSL запуск: `../docs/docker-wsl.md`
- Журнал разработки: `../docs/development-log.md`
- Текущая рабочая документация Pazaak: `../docs/pazaak-working.md`

## Запуск Актуального Проекта

Из WSL:

```bash
cd "/mnt/d/projects/star wars"
docker compose up --build
```

Проверки:

```bash
curl http://localhost:3000/api/health
curl http://localhost:5173/api/health
curl "http://localhost:5173/socket.io/?EIO=4&transport=polling"
```

Frontend открывается по адресу:

```text
http://localhost:5173
```

## Важно

Не добавляй новые игровые контракты в этот legacy backend. Все актуальные изменения API, realtime и minigames нужно делать в `../api` и фиксировать в рабочей документации.
