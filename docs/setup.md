# Muse setup guide

Configure two tasks for your Muse: a fast hook with poll_interval_secs=5 and a Telegram backfill check every 5 minutes. Update existing ones in place; create only if missing.

- Only access the fixed Relay domain; do not follow redirects.
- Enter the access key only through secure credential management; never put it in chat, scripts, logs or URLs.
- The keyless check hook only calls POST /v1/ready with signal_id; on wake, the processing task calls POST /v1/poll once via the secure connector.
- Backfill check: each round POST /v1/poll with {} directly; empty job means finish silently.
- Command timeouts: poll yield_ms=90000, event yield_ms=45000, file and event-file yield_ms=120000. If a command goes to background, wait with process.poll. If the result is unknown, do not claim again this round.
- Send the final answer with POST /v1/event using the same id and lease.

Contact: Telegram [@Sawg78](https://t.me/Sawg78)
