# Star Wars Telegram RPG Frontend

React + TypeScript Telegram Mini App frontend integrated from the Kimi Code CLI prototype.

## Local Setup

```powershell
copy .env.example .env
npm install
npm run dev
```

Default dev URL: `http://localhost:5173`.

Protected backend calls use Telegram `window.Telegram.WebApp.initData` when available. For local browser development, `.env.example` sets `VITE_DEV_TELEGRAM_ID`, which works with backend `DEV_AUTH_ENABLED=true`.

## Notes

- The Kimi static prototype remains in `../kimi/02.05`.
- Kimi audio planning assets live in `public/audio`: `audio-manifest.json`, `sound-prompts.md`, `audio-preview.html` and `audio-integration.md`.
- Generated sound files should be placed under `public/audio/sfx` and `public/audio/ambience`; the app already skips missing files silently until they exist.
- The Kaspersky script that appeared in Kimi's exported `index.html` was not copied.
- This frontend does not implement server calculations. Jobs, travel, shop, PvP and minigames call the NestJS API.
