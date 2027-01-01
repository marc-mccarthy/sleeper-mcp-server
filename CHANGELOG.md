# Changelog

## Unreleased
- `get_trending_players` with a `league_id` uses that league's sport, and an unknown league is an error. Before, an NBA league without `sport` was checked against NFL players, and an unknown league marked every player a free agent.
- `get_matchup` says why there is no matchup: `reason` is `not_started`, `season_over`, `not_set` (Sleeper has not paired the week yet, as between playoff rounds), `eliminated`, `missed_playoffs`, `playoff_bye` or `bye`, with a matching `note`.
- The nightly check accepts any of those reasons for the current week and checks projected totals on week 9.

## 3.2.0 — 2026-11-08
- **Decision tools** (deterministic, league-scored):
  - `optimize_lineup`: exact best legal lineup, keeps locked games in place, lists the swaps.
  - `preview_matchup`: margin, win chance, slot edges.
  - `suggest_waivers`: add/drop pairs ranked by rest-of-season best-lineup gain, K/DEF streaming, FAAB bids, protect list.
  - `analyze_trade`: both teams' best-lineup change for every remaining week, verdict, warnings.
  - `compare_players`.
  - `get_ros_projections`.
- **MCP prompts:** `weekly_checkup`, `trade_check`, `waiver_plan`.
- Moves count from the first week whose games are mostly unplayed (Sunday night counts from next week).
- Out/IR/suspended players are never started. An empty slot is shown instead.
- Less CPU per request: compact upstream rows and narrower NFL position filters.

## 3.1.0 — 2026-11-08
- New `get_depth_chart` (nfl, nba) from `/players/{sport}/{team}/depth_chart`, found by scanning GitHub projects. The earlier "no depth chart" exclusion was wrong: it probed the wrong path.
- coverage.csv: added E40 (depth chart) and E41/E42 (legacy `/v1/stats` and `/v1/projections`: same data as E21/E23, mapped, not called). Removed X05.

## 3.0.0 — 2026-11-08
- **All sports:** `sport` argument on every sport-level tool. Covers nfl, nba, mlb, nhl, wnba, cfb, cbb, lcs, lec, lck, cs, golf, mma, tennis, plus clubsoccer and intlsoccer for scores, stats and competitions. League tools follow the league's own sport.
- **Protocol:** MCP 2026-07-28 (stateless, `server/discover`, `resultType`, `ttlMs`/`cacheScope`, header validation, -32020/-32022 errors), with legacy 2025-11-25 / 2025-06-18 / 2025-03-26 / 2024-11-05 kept.
- **29 tools (was 19).** New: `get_sport_state` (replaces `get_nfl_state`), `get_user_drafts`, `get_draft`, `get_player`, `get_player_news`, `get_player_history`, `get_schedule` (with byes), `get_scores`, `get_teams`, `get_player_research`, `get_competitions`.
- `outputSchema` and `structuredContent` on every tool. Deterministic (sorted) tool order.
- Per-game aggregation for multi-game weeks (NBA etc.), with each game scored separately.
- Standings order and `standing` in `get_rosters`. Slot names on starters. Roster ownership in `get_league_users`. FA flag on trending players. Byes in `get_schedule`. Paging (`offset`/`next_offset`) on stats and projections.
- Fresher injury tags (game-day report). Private user fields removed. Avatar, headshot and logo URLs added.
- Edge caching, a concurrency limiter, and a retry on 429/5xx.

## 2.0.1 — 2026-11-07
- NFL only, 19 tools, league-scored projections. Legacy protocol only.
