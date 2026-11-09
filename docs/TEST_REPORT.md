# Test report — v3.2.0 (2026-11-08)

Run against production `https://sleeper-mcp.theory-of-mars.workers.dev/mcp`. Raw output is in `test/LIVE_RESULTS.txt`; local runs use the same tests.

| Layer | Test | Result |
|---|---|---|
| Protocol conformance | `test/protocol.mjs`: 2026-07-28 + 4 legacy versions, discover, tools, prompts, headers, errors, transport | **233/233** |
| Official SDK client | `@modelcontextprotocol/sdk` 1.32.2 connects, lists, calls | **pass** |
| Output schemas | `test/schema_check.mjs`: 56 calls, all 36 tools | **0 schema failures** |
| Smoke | `test/smoke.mjs`: 60 calls, 14 sports | **0 errors** |
| Lineup optimality | `test/advice.mjs`: every roster in 6 leagues (incl. IDP, superflex, NBA), 2 weeks each, against an independent exact solver (`scipy` linear_sum_assignment) | **all exact** (979/979 checks incl. legality, no Out/IR starters, totals) |
| Advice consistency | Trades mirrored and summed, verdict sign, errors for wrong players; waivers only add free agents, never drop IR/taxi/protected, bids within budget, streamers never cost a starter; prompts | **pass** |
| NFL scoring parity | Our points vs Sleeper's `starters_points`, 8 leagues | **0 mismatches** (local; see the note) |
| NBA scoring parity | Weekly totals explained by per-game scoring | **305/305** |
| Behaviour invariants | 20 checks | **0 failures** |
| Load | 100 concurrent | **0 errors**, p50 390 ms, p95 690 ms |
| Mutation | 26 data-tool bugs + 15 advice-tool bugs injected | **41/41 caught** |
| Drift | 42 upstream endpoints vs baseline | **0 breaking changes** |
| Model evals | 45 data questions (3 agents × 15) + 10 decision questions (1 agent), graded against raw Sleeper data | **45/45 and 10/10** after fixes; right tool 100% |

**Known limit:** on Cloudflare's free Workers plan, about 2% of production requests are stopped with error 1102 (CPU limit). These are cold requests that have to parse Sleeper's multi-MB player and projection files. The same tests pass locally with no limit. The fix is the Workers Paid plan ($5/month, 30 s CPU). Code-side reductions (compact rows, narrower filters) are already in.
