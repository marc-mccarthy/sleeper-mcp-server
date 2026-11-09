# Build log — Sleeper MCP v3

## Phase 0–1: sources and inventory
- Official docs: docs.sleeper.com (the full page saved to `docs/research/sleeper_docs/`). No `llms.txt` / `llms-full.txt` exists (all four candidate URLs return 404).
- Context7 (`/websites/sleeper`, complete content) returns the same 19 official endpoints. Its only other Sleeper entry is Cotlet (`/llmstxt/cotlet_dev_…`), a paid service that writes (lineups, claims, trades, chat) through the user's signed-in session, so it is out of scope (coverage.csv X02).
- GitHub scan of 12 public Sleeper projects (6 MCP servers, 5 API wrappers, 1 middleware): found `/players/{sport}/{team}/depth_chart` (added as E40) and the legacy `/v1/stats|projections` map forms (E41/E42, same data). Nothing else new.
- Endpoints probed live for all 14 sports with `state` (nfl, nba, mlb, nhl, wnba, cfb, cbb, lcs, lec, lck, cs, golf, mma, tennis) + soccer.
- The Sleeper web app was crawled logged-out with headless Chromium (`har.js`, `probe/har_requests.json`). It found `api.sleeper.app/scores|stats/{sport}/date/{date}`, `competitions/{clubsoccer|intlsoccer}` and the private `sleeper.com/graphql`.
- Result: `docs/coverage.csv` lists 39 endpoints (18 documented + 21 undocumented, incl. CDN images), each with a tool and tests, and 6 excluded with reasons.

## Decisions
- **Hand-rolled protocol, not the SDK:** the official TypeScript SDK (latest 1.32.2, 2026-10-23) still tops out at 2025-11-25, so it cannot serve 2026-07-28. The server implements both eras itself and is checked against the spec (`schema.ts` + transport docs for 2026-07-28) and against the SDK as a legacy client.
- **One `sport` argument** instead of per-sport tools (29 tools, not 29×14).
- **Production at a new URL** `sleeper-mcp.theory-of-mars.workers.dev`. The old `sleeper.theory-of-mars.workers.dev` keeps v2.0.1, because the nwr skill's fixed scripts parse v2's list-shaped outputs. Move the skill when convenient.
- Deploy path: the Cloudflare API via the connector. A short-lived uploader worker + KV moved the 50 KB bundle; both were deleted after the deploy.

## Bugs found and fixed during the build
1. NBA weekly feeds return one row per game. v2-style code kept only the last game (Jokić 28.9 vs Sleeper 79.75). Now each game is scored and summed → 308/308.
2. NFL stats included `TEAM_*` total rows at the top of the rankings. These are now filtered.
3. Sleeper's unfiltered NFL projection feed carries stale injury tags (Mahomes null vs Questionable). NFL requests now always send the position filter.
4. Legacy bad-version errors returned HTTP 200. They now return 400.
5. Eval findings (see TEST_REPORT) were fixed and rerun.

## v3.2 decisions
- The lineup optimiser is an exact assignment (Hungarian algorithm), verified against `scipy.optimize.linear_sum_assignment` on every roster in 6 leagues.
- Moves count from the first week whose games are mostly unplayed. Streamers (K/DEF) count only for that week, but the player dropped for them is judged over the whole horizon.
- Free plan CPU: compact rows and narrower filters cut CPU per request. About 2% of cold requests still hit error 1102 on the free plan. Workers Paid removes it.
