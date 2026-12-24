# Sleeper MCP server (unofficial)

[![CI](https://github.com/marc-mccarthy/sleeper-mcp-server/actions/workflows/ci.yml/badge.svg)](https://github.com/marc-mccarthy/sleeper-mcp-server/actions/workflows/ci.yml)
[![Nightly](https://github.com/marc-mccarthy/sleeper-mcp-server/actions/workflows/nightly.yml/badge.svg)](https://github.com/marc-mccarthy/sleeper-mcp-server/actions/workflows/nightly.yml)

A read-only MCP server that gives any AI assistant Sleeper fantasy data **and real decisions**, all scored with your league's own rules, for every sport Sleeper covers: NFL, NBA, MLB, NHL, WNBA, college football and basketball, LoL esports (LCS/LEC/LCK), CS, golf, MMA, tennis and soccer.

> Unofficial. Not affiliated with or endorsed by Sleeper. Uses Sleeper's public read-only API. It never asks for a login.

**Endpoint:** `https://sleeper-mcp-server.mccorlabs.com/mcp` (Streamable HTTP, no auth)

## Decisions (computed on the server, same answer every time)

| Tool | Answers |
|---|---|
| `optimize_lineup` | Your best legal lineup for the week, the swaps to make, and the points gained. Exact optimum (checked against an independent solver on every roster in 6 leagues). Locked games stay put. |
| `preview_matchup` | Both teams' best and current lineups, projected margin, win chance, slot-by-slot edges |
| `suggest_waivers` | Add/drop pairs ranked by how much they improve your best lineup for the rest of the season (K/DEF: this week), with FAAB bids |
| `analyze_trade` | Change in both teams' best-lineup points each remaining week, a verdict, and roster and deadline warnings |
| `compare_players` | This week, rest of season, last 3 weeks, ownership and who rosters them |
| `get_ros_projections` | Week-by-week rest-of-season projections in your scoring (byes = 0) |

Plus 30 data tools (leagues, rosters, matchups, brackets, transactions, drafts, players, news, game logs, depth charts, ownership, trending, schedules with byes, live scores, teams) and 3 prompts (`weekly_checkup`, `trade_check`, `waiver_plan`). Full list: [docs/TOOLS.md](docs/TOOLS.md).

It cannot set lineups, make claims or trades, or read chat. Sleeper has no public write API.

## Connect

| Client | How |
|---|---|
| Claude (web/desktop) | Settings → Connectors → Add custom connector → paste the endpoint URL |
| Claude Code | `claude mcp add --transport http sleeper https://sleeper-mcp-server.mccorlabs.com/mcp` |
| ChatGPT | Settings → Connectors → Create → paste the endpoint URL (no auth) |
| Cursor / VS Code | `{"mcpServers": {"sleeper": {"url": "https://sleeper-mcp-server.mccorlabs.com/mcp"}}}` |

Try: *"My Sleeper username is X. Do my weekly checkup."*

## How it's checked

Every push runs the full suite. Every night, production and all 42 upstream endpoints are re-checked, and an issue is opened if anything breaks.

- Points match Sleeper's own numbers exactly (thousands of NFL starters across 8 leagues; every NBA player-week)
- Lineups are exactly optimal (independent `scipy` assignment solver)
- MCP 2026-07-28 + legacy 2025-11-25 / 2025-06-18 / 2025-03-26 / 2024-11-05 conformance
- Every tool's output validates against its `outputSchema`
- Mutation testing: every injected bug is caught
- Model evals: questions answered by agents using only these tools, graded against raw Sleeper data

See [docs/coverage.csv](docs/coverage.csv) (every endpoint → tool → test) and [docs/CONSTRAINTS.md](docs/CONSTRAINTS.md).

## Develop

```bash
pnpm install --frozen-lockfile && pip install numpy scipy
pnpm test                     # runs against live Sleeper data, locally
pnpm deploy:local                      # local server at http://localhost:8787/mcp
pnpm deploy:prod            # op run over app.prod.env (1Password); or push to main (CI deploys)
pnpm deploy:dev        # dev copy, op run over app.dev.env; or merge to develop (CI deploys)
```

The dev copy is a separate Worker, `sleeper-mcp-server-dev`, at
`https://dev.sleeper-mcp-server.mccorlabs.com/mcp`. A merge to `develop` deploys it; a merge to
`main` deploys the live server. Feature branches open pull requests into `develop`, which only run
the tests, and only `develop` merges into `main`.

MIT licensed. See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md).
