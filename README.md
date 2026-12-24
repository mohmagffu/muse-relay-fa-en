# Muse Relay — Telegram × Cloudflare Workers

**Use and manage multiple Muses inside Telegram.** Private chats get automatic context compression; group chats support multi-assistant discussion and smart moderation.

Admin panel languages: **Persian (default, RTL)** and **English (LTR)** — switch anytime with the language button in the panel.

## Features

| Feature | How it works |
| --- | --- |
| Private-chat compression | Every 12 Q&A rounds are summarized automatically; follow-ups receive the summary plus the latest rounds. |
| D1 context storage | Private Q&A is encrypted in Cloudflare D1, isolated per Muse, user and topic; last 24 hours of context is loaded. |
| Smart group moderation | Assign a duty Muse per group with separate delete / mute / ban permissions (off by default). |
| Multi-assistant discussion | Groups can use mention-only replies, free participation, or 2–6 rounds of automatic discussion. |
| Multi-bot routing | Manage several Telegram bots in the panel; one bot can route by user whitelist to different Muses, each with its own key and prompt. |

## Quick start

You need a Cloudflare account, a GitHub account, a bot created with [BotFather](https://t.me/BotFather), and a Muse that can run a hosted hook and call HTTP APIs securely.

1. Deploy this repo to Cloudflare Workers with a new empty D1 database (binding name `DB`, deploy command `npm run deploy`). Tables are created automatically.
2. Set two secrets: `ADMIN_PASSWORD` (panel login) and `BRIDGE_KEY` (encryption key, e.g. `openssl rand -hex 32`). Back up `BRIDGE_KEY` separately; changing it makes saved credentials undecryptable.
3. Open the deployed HTTPS address, log in, and paste your Bot Token under "Telegram bots". The panel sets the webhook for you.
4. Create a Muse, pick the bot, add your numeric Telegram user ID to the whitelist, keep private chat whitelist-only and groups off at first.
5. Copy the setup guide from the panel to your Muse and store the access key in secure credential management. Send a private message to the bot to verify.

> [!IMPORTANT]
> One bot has one webhook. Use a new test bot for trials; connecting an existing bot replaces its current webhook.

## Local development

Node.js 24. Copy `.dev.vars.example` to `.dev.vars` and fill in local test values.

```sh
npm ci
npm test
npm run dev
```

## Credits & contact

Based on the original open-source project [aozorae/muse-telegram-bridge](https://github.com/aozorae/muse-telegram-bridge), translated to Persian/English. MIT License — see [LICENSE](LICENSE).

Telegram: [@Sawg78](https://t.me/Sawg78)

Persian version: [README.fa.md](README.fa.md)
