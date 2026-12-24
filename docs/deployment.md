# Deployment & maintenance

See [README](../README.md) for quick start. Panel languages: Persian (default) and English, switchable in the panel.

- Worker: Cloudflare Workers, entry `src/index.js`, static panel from `public/`.
- Database: Cloudflare D1, binding `DB`; migrations in `migrations/` run with `npm run deploy`.
- Secrets: `ADMIN_PASSWORD`, `BRIDGE_KEY` (back it up; rotating it breaks saved credentials).
- Cron: every 5 minutes (cleanup). Telegram webhook is set from the panel when connecting a bot.
- One bot = one webhook. Test with a separate bot first.

Contact: Telegram [@Sawg78](https://t.me/Sawg78)
