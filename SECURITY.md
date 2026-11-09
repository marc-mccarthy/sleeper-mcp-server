# Security

- **Read-only.** Every tool is `readOnlyHint: true`, `destructiveHint: false`. No write endpoints exist upstream, and none are called.
- **No credentials.** The server never asks for, stores or forwards a Sleeper login, cookie or token. There is no auth because all data is public.
- **No storage of user data.** Responses are cached only in Cloudflare's edge cache and per-isolate memory for minutes to hours. There are no logs of arguments.
- **Input validation.** Every argument is checked against its schema (types, ranges, id patterns, enums, no unknown keys) before any upstream call. Ids are digits-only, and player ids are restricted to `[A-Za-z0-9_-]`, so they cannot inject paths.
- **Transport.** POST only; GET/DELETE return 405. Invalid `Origin` headers (non-https, non-localhost) get 403. For 2026-07-28, `MCP-Protocol-Version`, `Mcp-Method` and `Mcp-Name` must match the body or the request gets 400/-32020. There are no session ids.
- **Privacy filter.** User objects are reduced to user_id, username, display_name, avatar and is_bot.
- Report issues to the repository owner.
