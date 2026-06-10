# Git Workflow

Проект теперь ведётся через Git.

## Основные Правила

- Основная ветка: `main`.
- Первый локальный снимок проекта уже оформлен коммитом `Initial project import`.
- Удалённый репозиторий должен быть приватным.
- Локальные зависимости, сборки, `.env`, логи, Python-кеши и `.agent` не коммитятся и описаны в `.gitignore`.
- Перед началом новой задачи проверяй состояние:

```powershell
git status --short --branch
```

- После завершения задачи:

```powershell
git add <changed-files>
git commit -m "<short description>"
git push
```

## Документация И Проверки

- Каждое изменение проекта фиксируется в `docs/development-log.md`.
- Если меняется Pazaak, синхронно обновляется `docs/pazaak-working.md`.
- Перед коммитом запускается минимальная релевантная проверка из `AGENTS.md`.
- Если проверку нельзя запустить, причина и остаточный риск фиксируются в журнале разработки.

## Удалённый Репозиторий

Приватный GitHub-репозиторий:

```text
https://github.com/Zaalar/star-wars-telegram-rpg
```

Локальная ветка `main` публикуется командой:

```powershell
git push -u origin main
```

После первого push достаточно:

```powershell
git push
```
