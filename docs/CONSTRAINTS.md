# Constraints and decisions

## Terms and naming
- Sleeper's API is free for non-commercial use. Monetising this server (ads, paid tiers, resale) needs a licence from Sleeper first (contact them via docs.sleeper.com).
- Name it "Unofficial MCP server for Sleeper". No Sleeper logo or branding.
- Trending data: credit Sleeper wherever it is shown. `get_trending_players` returns an `attribution` field.

## Rate limits and caching
- Sleeper asks for fewer than 1,000 calls/min per IP. Upstream fetches go through Cloudflare's edge cache (`cacheTtl` per endpoint: 30 s for live league data, 5 min for projections and trending, 1 h for users and schedules, 24 h for player lists and teams) and a per-isolate limit of 12 in-flight requests with one retry on 429/5xx.
- `/players/{sport}` (5–11 MB) is fetched at most once per 24 h at the edge and kept compact in memory for 12 h, 3 sports at a time.
- Soccer player maps (19 MB+) are never loaded whole. `search_players` does not support soccer; use `get_player` with an id.

## Sports
- Season-long leagues exist only for nfl and nba (Sleeper returns no leagues for other sports). All other sports are covered for players, stats, scores, schedules, teams and state.
- Projections exist for nfl and nba only.
- NBA (and other multi-game-week sports) return one stats row per game. The server scores each game with the league settings and sums them, so per-game bonuses count correctly. Sleeper's NBA matchup totals only count the days a player was in the lineup, so a weekly total from `get_player_stats` can be higher than that player's matchup points.
- Without a league_id, NFL uses the half-PPR/PPR/standard presets. Other sports use Sleeper's `pts_std`, else its DFS points (`pts_std_dfs`), and say so in `scoring_format`.

## Data notes
- The injury tag shown for a week comes from that week's projection feed (the game-day report). The daily player file can lag.
- `/user/{id}` returns private-looking fields (email, phone, token) that are always null. The server never passes them on.
- Sleeper's undocumented endpoints (api.sleeper.com, api.sleeper.app/scores|stats/date) can change without notice. `test/drift.py` checks them.

## Excluded on purpose
See `coverage.csv` rows X01–X06: the private GraphQL API, all writes (no public write API; would need a user's session token), the docs typo `loses_bracket`, empty `schedule/date`, missing `depth_charts`, and telemetry endpoints.
