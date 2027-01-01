# Tools

36 read-only tools. Every tool has `readOnlyHint: true`, an `inputSchema` with `additionalProperties: false`, and an `outputSchema` that its `structuredContent` always matches. Generated from the live `tools/list`.

| Tool | What it answers | Sleeper endpoints |
|---|---|---|
| `analyze_trade` | Evaluates a trade for both teams in a league: rest-of-season projected points of the players moving, and the change in each… | E01, E04, E05, E06, E13, E17, E21, E29 |
| `compare_players` | Side-by-side comparison of 2-10 players in a league's scoring (or a preset): this week's projection and opponent,… | E04, E05, E06, E13, E17, E21, E23, E29, E33 |
| `get_competitions` | Soccer competitions Sleeper covers (club or international): name, abbreviation, season and stages. | E36 |
| `get_depth_chart` | A team's depth chart by position slot (e.g. QB, RB, WR1, WR2, WR3, TE, K, LDE, MLB, LCB, FS for NFL; PG, SG, SF, PF, C for… | E13, E17, E21, E40 |
| `get_draft` | One draft in full: type (snake/auction/linear), status, settings (rounds, timer, budget), draft order by user and slot→roster… | E14, E16 |
| `get_draft_picks` | Every pick made in a draft, in order: round, pick number, slot, roster, who picked, the player (name, position, team), keeper… | E14, E15, E17 |
| `get_drafts` | All drafts for a league (type, status, start time, order, settings). Use get_draft or get_draft_picks for one draft. | E12 |
| `get_free_agents` | Best players not on any roster in a league (any sport with projections), sorted by league-scored projection for the week.… | E04, E05, E13, E17, E21 |
| `get_league` | Everything about one league: sport, slots and which positions each slot accepts, full scoring_settings and format,… | E04 |
| `get_league_users` | Every member of a league: user_id, display name, team name, which roster they own or co-own (roster_id, role), commissioner… | E05, E06 |
| `get_matchup` | One user's matchup for a week: their lineup and their opponent's, with league-scored projections, projected totals and actual… | E01, E04, E05, E06, E07, E08, E13, E17, E21 |
| `get_matchups` | Every head-to-head matchup in a league for a week: both lineups with league-scored projections, projected totals and actual… | E04, E05, E06, E07, E13, E17, E21 |
| `get_my_roster` | One user's roster in a league: starters (an empty slot shows as id "0"), bench, IR, taxi, record, FAAB used, with injury… | E01, E04, E05, E06, E13, E17, E21 |
| `get_player` | One player's full profile by player_id (any sport): team, positions, status, depth chart, bio, external ids, headshot URL, plus… | E13, E21, E31 |
| `get_player_history` | One player's stats or projections for every week of a season (game log), with fantasy points per week (league-scored if… | E04, E13, E17, E25, E26 |
| `get_player_news` | Latest news blurbs for one player (headline, analysis, source, published time). Available mainly for NFL (and some college… | E32 |
| `get_player_research` | How widely each player is rostered and started across Sleeper leagues for a week (or the season): owned % and started %.… | E13, E17, E33 |
| `get_player_stats` | Actual stat lines and fantasy points for a week, a whole season or one calendar date, any sport. Scored with a league's… | E04, E13, E17, E23, E24, E30 |
| `get_playoff_bracket` | A league's playoff bracket(s): winners, losers or both. Each match: round r, match m, roster ids t1/t2, winner w, loser l,… | E08, E09 |
| `get_projections` | Projected stat lines and fantasy points for a week (or the whole season), any sport with projections (nfl, nba). Scored with a… | E04, E13, E17, E21, E22 |
| `get_ros_projections` | League-scored projections for every remaining week through the league's last playoff week (or a chosen week): per-week points… | E04, E05, E06, E13, E17, E21, E29 |
| `get_rosters` | Every team in a league: owner, record, points for/against, waiver position and FAAB used, starters/bench/IR/taxi with injury… | E04, E05, E06, E13, E17, E21 |
| `get_schedule` | A sport's game schedule for a season (regular or post): week, date, home, away, status. Filter by week or team. Use it to find… | E13, E27 |
| `get_scores` | Live and final game scores for a sport, by calendar date (any sport incl. golf, tennis, soccer) or by season + week (nfl, nba,… | E13, E17, E28, E29 |
| `get_sport_state` | Current season, week (leg), season type and key dates for a sport. Use it to learn 'this week' before other calls. | E13 |
| `get_teams` | All teams in a sport with full name, city, conference/division, colors, and (NFL) bye week, head coach and coordinators. | E34 |
| `get_traded_picks` | Every future draft pick in a league that has changed hands: season, round, original roster (roster_id), current owner… | E11 |
| `get_transactions` | A league's transactions for a week/round: waiver claims (with FAAB bids), free-agent adds, drops, trades (incl. traded picks… | E04, E10, E13, E17 |
| `get_trending_players` | Most added or dropped players across all Sleeper leagues over the last N hours (default 24). Data from Sleeper; credit Sleeper… | E04, E05, E17, E18 |
| `get_user` | Look up a Sleeper user by username or user id: user_id, username, display_name, avatar URLs. | E01 |
| `get_user_drafts` | All drafts a user is in for a sport and season (league drafts and mock drafts): draft_id, type, status, start time, settings. | E01, E03, E13 |
| `get_user_leagues` | All of a user's leagues for a sport and season (default: nfl, current season) with slots, scoring format, waivers and playoff… | E01, E02, E13 |
| `optimize_lineup` | The best legal lineup for a user's team this week (or any week) under the league's own slots and scoring, using league-scored… | E01, E04, E05, E06, E13, E17, E21, E29 |
| `preview_matchup` | A user's matchup for a week: both teams' best possible lineups and current lineups with league-scored projections, the… | E01, E04, E05, E06, E07, E13, E17, E21 |
| `search_players` | Find players by name (and/or position, team) in any sport: player_id, positions, team, status, injury, depth chart, age,… | E13, E17, E21 |
| `suggest_waivers` | Ranked add/drop moves for a user's team: each free agent paired with the drop that most improves the best-lineup points over… | E01, E04, E05, E06, E13, E17, E21, E29 |

## Details

### `analyze_trade` — Analyze trade

Evaluates a trade for both teams in a league: rest-of-season projected points of the players moving, and the change in each team's best-lineup points for every remaining week (the number that decides who wins). Give the players you send and receive; the other team is found automatically.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `username` | string | yes | Sleeper username or user id. |
| `league_id` | string | yes | Sleeper league id (from get_user_leagues). |
| `give` | array | yes | Players as Sleeper ids or names, e.g. ["4046", "Josh Allen"] |
| `get` | array | yes | Players as Sleeper ids or names, e.g. ["4046", "Josh Allen"] |
| `through_week` | integer | no | Week / scoring period (default: the sport's current week). NFL weeks are 1-18.; 1–30 |

Returns (top-level): `verdict`, `you`, `partner`, `weeks`. Upstream: E01, E04, E05, E06, E13, E17, E21, E29.

### `compare_players` — Compare players

Side-by-side comparison of 2-10 players in a league's scoring (or a preset): this week's projection and opponent, rest-of-season projection, last 3 weeks and season points, injury, ownership %, and who rosters them in the league.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `players` | array | yes | Players as Sleeper ids or names, e.g. ["4046", "Josh Allen"] |
| `league_id` | string | no | Sleeper league id (from get_user_leagues). |
| `sport` | string (nfl / nba / mlb / nhl / wnba / cfb / cbb / lcs / lec / lck / cs / golf / mma / tennis) | no | Sport (default nfl). Season-long leagues exist for nfl and nba.; default "nfl" |
| `preset` | string (half_ppr / ppr / std) | no |  |

Returns (top-level): `players`, `best_this_week`, `best_rest_of_season`. Upstream: E04, E05, E06, E13, E17, E21, E23, E29, E33.

### `get_competitions` — Soccer competitions

Soccer competitions Sleeper covers (club or international): name, abbreviation, season and stages.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `sport` | string (clubsoccer / intlsoccer) | no | default "clubsoccer" |

Returns (top-level): `sport`, `competitions`. Upstream: E36.

### `get_depth_chart` — Depth chart

A team's depth chart by position slot (e.g. QB, RB, WR1, WR2, WR3, TE, K, LDE, MLB, LCB, FS for NFL; PG, SG, SF, PF, C for NBA), players in order (1st string first) with names, injury tags and status. Available for nfl and nba.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `sport` | string (nfl / nba) | no | default "nfl" |
| `team` | string | yes | Team abbreviation, e.g. KC or LAL |

Returns (top-level): `sport`, `team`, `depth_chart`. Upstream: E13, E17, E21, E40.

### `get_draft` — Draft

One draft in full: type (snake/auction/linear), status, settings (rounds, timer, budget), draft order by user and slot→roster mapping, plus every traded pick in that draft.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `draft_id` | string | yes | Sleeper draft id (from get_drafts or get_user_drafts). |

Returns (top-level): `draft`, `traded_picks`. Upstream: E14, E16.

### `get_draft_picks` — Draft picks

Every pick made in a draft, in order: round, pick number, slot, roster, who picked, the player (name, position, team), keeper flag and auction amount.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `draft_id` | string | yes | Sleeper draft id (from get_drafts or get_user_drafts). |
| `limit` | integer | no | default 1000; 1–1000 |

Returns (top-level): `draft_id`, `picks`. Upstream: E14, E15, E17.

### `get_drafts` — League drafts

All drafts for a league (type, status, start time, order, settings). Use get_draft or get_draft_picks for one draft.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `league_id` | string | yes | Sleeper league id (from get_user_leagues). |

Returns (top-level): `league_id`, `drafts`. Upstream: E12.

### `get_free_agents` — Free agents

Best players not on any roster in a league (any sport with projections), sorted by league-scored projection for the week. Healthy players only unless include_injured. Use for waiver pickups and streaming (K, DEF, IDP).

| Argument | Type | Required | Notes |
|---|---|---|---|
| `league_id` | string | yes | Sleeper league id (from get_user_leagues). |
| `position` | string | no | Position, e.g. QB/RB/WR/TE/K/DEF (NFL), DL/LB/DB (NFL IDP), PG/SG/SF/PF/C (NBA). |
| `week` | integer | no | Week / scoring period (default: the sport's current week). NFL weeks are 1-18.; 1–30 |
| `limit` | integer | no | default 15; 1–200 |
| `include_injured` | boolean | no | default false |

Returns (top-level): `league_id`, `week`, `players`. Upstream: E04, E05, E13, E17, E21.

### `get_league` — League

Everything about one league: sport, slots and which positions each slot accepts, full scoring_settings and format, waivers/FAAB, position limits, IR and taxi rules, playoff format, trade deadline, raw settings.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `league_id` | string | yes | Sleeper league id (from get_user_leagues). |

Returns (top-level): `league_id`, `name`, `sport`, `scoring_settings`, `roster_positions`, `slot_eligibility`. Upstream: E04.

### `get_league_users` — League members

Every member of a league: user_id, display name, team name, which roster they own or co-own (roster_id, role), commissioner flag, avatar URLs.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `league_id` | string | yes | Sleeper league id (from get_user_leagues). |

Returns (top-level): `league_id`, `users`. Upstream: E05, E06.

### `get_matchup` — My matchup

One user's matchup for a week: their lineup and their opponent's, with league-scored projections, projected totals and actual points. With no matchup, you and opponent are null and reason says why: not_started, season_over, not_set (Sleeper has not paired the week yet), eliminated, missed_playoffs, playoff_bye or bye.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `username` | string | yes | Sleeper username or user id. |
| `league_id` | string | yes | Sleeper league id (from get_user_leagues). |
| `week` | integer | no | Week / scoring period (default: the sport's current week). NFL weeks are 1-18.; 1–30 |

Returns (top-level): `week`, `you`, `opponent`, `reason`, `note`. Upstream: E01, E04, E05, E06, E07, E08, E13, E17, E21.

### `get_matchups` — Matchups

Every head-to-head matchup in a league for a week: both lineups with league-scored projections, projected totals and actual points so far.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `league_id` | string | yes | Sleeper league id (from get_user_leagues). |
| `week` | integer | no | Week / scoring period (default: the sport's current week). NFL weeks are 1-18.; 1–30 |

Returns (top-level): `league_id`, `week`, `matchups`. Upstream: E04, E05, E06, E07, E13, E17, E21.

### `get_my_roster` — My roster

One user's roster in a league: starters (an empty slot shows as id "0"), bench, IR, taxi, record, FAAB used, with injury status, league-scored projection (proj) and opponent for the week, and each starting slot's name.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `username` | string | yes | Sleeper username or user id. |
| `league_id` | string | yes | Sleeper league id (from get_user_leagues). |
| `week` | integer | no | Week / scoring period (default: the sport's current week). NFL weeks are 1-18.; 1–30 |

Returns (top-level): `roster_id`, `week`, `starters`, `bench`. Upstream: E01, E04, E05, E06, E13, E17, E21.

### `get_player` — Player

One player's full profile by player_id (any sport): team, positions, status, depth chart, bio, external ids, headshot URL, plus injury_this_week (the game-day designation such as Questionable, from this week's report) and this week's opponent.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `player_id` | string | yes | Sleeper player id (from search_players). NFL team defenses use the team abbreviation, e.g. "KC". |
| `sport` | string (nfl / nba / mlb / nhl / wnba / cfb / cbb / lcs / lec / lck / cs / golf / mma / tennis / clubsoccer / intlsoccer) | no | Sport (default nfl).; default "nfl" |

Returns (top-level): `sport`, `player`. Upstream: E13, E21, E31.

### `get_player_history` — Player game log

One player's stats or projections for every week of a season (game log), with fantasy points per week (league-scored if league_id given) and the season total.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `player_id` | string | yes | Sleeper player id (from search_players). NFL team defenses use the team abbreviation, e.g. "KC". |
| `sport` | string (nfl / nba / mlb / nhl / wnba / cfb / cbb / lcs / lec / lck / cs / golf / mma / tennis) | no | Sport (default nfl). Season-long leagues exist for nfl and nba.; default "nfl" |
| `kind` | string (stats / projections) | no | default "stats" |
| `season` | string | no | Season year, e.g. "2026" (default: current). |
| `season_type` | string (regular / post / pre) | no | default "regular" |
| `league_id` | string | no | Sleeper league id (from get_user_leagues). |
| `preset` | string (half_ppr / ppr / std) | no |  |

Returns (top-level): `player_id`, `season`, `weeks`, `total`. Upstream: E04, E13, E17, E25, E26.

### `get_player_news` — Player news

Latest news blurbs for one player (headline, analysis, source, published time). Available mainly for NFL (and some college football).

| Argument | Type | Required | Notes |
|---|---|---|---|
| `player_id` | string | yes | Sleeper player id (from search_players). NFL team defenses use the team abbreviation, e.g. "KC". |
| `sport` | string (nfl / nba / mlb / nhl / wnba / cfb / cbb / lcs / lec / lck / cs / golf / mma / tennis) | no | Sport (default nfl). Season-long leagues exist for nfl and nba.; default "nfl" |
| `limit` | integer | no | default 10; 1–50 |

Returns (top-level): `player_id`, `news`. Upstream: E32.

### `get_player_research` — Ownership and start rates

How widely each player is rostered and started across Sleeper leagues for a week (or the season): owned % and started %. Available for nfl and nba.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `sport` | string (nfl / nba / mlb / nhl / wnba / cfb / cbb / lcs / lec / lck / cs / golf / mma / tennis) | no | Sport (default nfl). Season-long leagues exist for nfl and nba.; default "nfl" |
| `season` | string | no | Season year, e.g. "2026" (default: current). |
| `week` | integer | no | Week / scoring period (default: the sport's current week). NFL weeks are 1-18.; 1–30 |
| `season_type` | string (regular / post / pre) | no | default "regular" |
| `player_ids` | array | no |  |
| `limit` | integer | no | default 50; 1–500 |

Returns (top-level): `sport`, `season`, `players`. Upstream: E13, E17, E33.

### `get_player_stats` — Player stats

Actual stat lines and fantasy points for a week, a whole season or one calendar date, any sport. Scored with a league's scoring_settings when league_id is given, else a preset. Filter by position or player ids.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `sport` | string (nfl / nba / mlb / nhl / wnba / cfb / cbb / lcs / lec / lck / cs / golf / mma / tennis / clubsoccer / intlsoccer) | no | Sport (default nfl).; default "nfl" |
| `league_id` | string | no | Sleeper league id (from get_user_leagues). |
| `preset` | string (half_ppr / ppr / std) | no |  |
| `season` | string | no | Season year, e.g. "2026" (default: current). |
| `week` | integer | no | Week / scoring period (default: the sport's current week). NFL weeks are 1-18.; 1–30 |
| `whole_season` | boolean | no | default false |
| `date` | string | no | Date YYYY-MM-DD (US Eastern game date). |
| `season_type` | string (regular / post / pre) | no | default "regular" |
| `position` | string | no | Position, e.g. QB/RB/WR/TE/K/DEF (NFL), DL/LB/DB (NFL IDP), PG/SG/SF/PF/C (NBA). |
| `player_ids` | array | no |  |
| `limit` | integer | no | default 50; 1–500 |
| `offset` | integer | no | Skip this many rows (paging; see next_offset).; default 0; 0–20000 |
| `include_stats` | boolean | no | default false |

Returns (top-level): `sport`, `season`, `week`, `scoring_format`, `players`. Upstream: E04, E13, E17, E23, E24, E30.

### `get_playoff_bracket` — Playoff bracket

A league's playoff bracket(s): winners, losers or both. Each match: round r, match m, roster ids t1/t2, winner w, loser l, placement p, and where teams came from.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `league_id` | string | yes | Sleeper league id (from get_user_leagues). |
| `bracket` | string (winners / losers / both) | no | default "both" |

Returns (top-level): `league_id`, `winners`, `losers`. Upstream: E08, E09.

### `get_projections` — Projections

Projected stat lines and fantasy points for a week (or the whole season), any sport with projections (nfl, nba). Scored with a league's scoring_settings when league_id is given, else a preset. NFL first downs are re-estimated from yards at measured per-position rates, since Sleeper projects them as yards/10. Filter by position or player ids.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `sport` | string (nfl / nba / mlb / nhl / wnba / cfb / cbb / lcs / lec / lck / cs / golf / mma / tennis) | no | Sport (default nfl). Season-long leagues exist for nfl and nba.; default "nfl" |
| `league_id` | string | no | Sleeper league id (from get_user_leagues). |
| `preset` | string (half_ppr / ppr / std) | no | NFL preset when no league_id (default half_ppr). |
| `season` | string | no | Season year, e.g. "2026" (default: current). |
| `week` | integer | no | Week / scoring period (default: the sport's current week). NFL weeks are 1-18.; 1–30 |
| `whole_season` | boolean | no | default false |
| `season_type` | string (regular / post / pre) | no | default "regular" |
| `position` | string | no | Position, e.g. QB/RB/WR/TE/K/DEF (NFL), DL/LB/DB (NFL IDP), PG/SG/SF/PF/C (NBA). |
| `player_ids` | array | no |  |
| `limit` | integer | no | default 50; 1–500 |
| `offset` | integer | no | Skip this many rows (paging; see next_offset).; default 0; 0–20000 |
| `include_stats` | boolean | no | default false |

Returns (top-level): `sport`, `season`, `week`, `scoring_format`, `players`. Upstream: E04, E13, E17, E21, E22.

### `get_ros_projections` — Rest-of-season projections

League-scored projections for every remaining week through the league's last playoff week (or a chosen week): per-week points and the total, for given players or the best at a position. Byes count as 0.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `league_id` | string | yes | Sleeper league id (from get_user_leagues). |
| `players` | array | no | Players as Sleeper ids or names, e.g. ["4046", "Josh Allen"] |
| `position` | string | no | Position, e.g. QB/RB/WR/TE/K/DEF (NFL), DL/LB/DB (NFL IDP), PG/SG/SF/PF/C (NBA). |
| `from_week` | integer | no | Week / scoring period (default: the sport's current week). NFL weeks are 1-18.; 1–30 |
| `through_week` | integer | no | Week / scoring period (default: the sport's current week). NFL weeks are 1-18.; 1–30 |
| `limit` | integer | no | default 20; 1–100 |

Returns (top-level): `league_id`, `weeks`, `players`. Upstream: E04, E05, E06, E13, E17, E21, E29.

### `get_rosters` — All rosters

Every team in a league: owner, record, points for/against, waiver position and FAAB used, starters/bench/IR/taxi with injury status and the league-scored projection for the week. Standings = sort by wins then points_for.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `league_id` | string | yes | Sleeper league id (from get_user_leagues). |
| `week` | integer | no | Week / scoring period (default: the sport's current week). NFL weeks are 1-18.; 1–30 |

Returns (top-level): `league_id`, `week`, `scoring_format`, `rosters`. Upstream: E04, E05, E06, E13, E17, E21.

### `get_schedule` — Schedule

A sport's game schedule for a season (regular or post): week, date, home, away, status. Filter by week or team. Use it to find byes (NFL teams missing from a week).

| Argument | Type | Required | Notes |
|---|---|---|---|
| `sport` | string (nfl / nba / mlb / nhl / wnba / cfb / cbb / lcs / lec / lck / cs / golf / mma / tennis) | no | Sport (default nfl). Season-long leagues exist for nfl and nba.; default "nfl" |
| `season` | string | no | Season year, e.g. "2026" (default: current). |
| `season_type` | string (regular / post) | no | default "regular" |
| `week` | integer | no | Week / scoring period (default: the sport's current week). NFL weeks are 1-18.; 1–30 |
| `team` | string | no |  |

Returns (top-level): `sport`, `season`, `games`. Upstream: E13, E27.

### `get_scores` — Scores

Live and final game scores for a sport, by calendar date (any sport incl. golf, tennis, soccer) or by season + week (nfl, nba, cfb, cbb): teams, score, status, period, clock.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `sport` | string (nfl / nba / mlb / nhl / wnba / cfb / cbb / lcs / lec / lck / cs / golf / mma / tennis / clubsoccer / intlsoccer) | no | Sport (default nfl).; default "nfl" |
| `date` | string | no | Date YYYY-MM-DD (US Eastern game date). |
| `season` | string | no | Season year, e.g. "2026" (default: current). |
| `week` | integer | no | Week / scoring period (default: the sport's current week). NFL weeks are 1-18.; 1–30 |
| `season_type` | string (regular / post / pre) | no | default "regular" |

Returns (top-level): `sport`, `games`. Upstream: E13, E17, E28, E29.

### `get_sport_state` — Sport state

Current season, week (leg), season type and key dates for a sport. Use it to learn 'this week' before other calls.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `sport` | string (nfl / nba / mlb / nhl / wnba / cfb / cbb / lcs / lec / lck / cs / golf / mma / tennis) | no | Sport (default nfl). Season-long leagues exist for nfl and nba.; default "nfl" |

Returns (top-level): `sport`, `available`, `state`. Upstream: E13.

### `get_teams` — Teams

All teams in a sport with full name, city, conference/division, colors, and (NFL) bye week, head coach and coordinators.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `sport` | string (nfl / nba / mlb / nhl / wnba / cfb / cbb / lcs / lec / lck / cs / golf / mma / tennis) | no | Sport (default nfl). Season-long leagues exist for nfl and nba.; default "nfl" |
| `team` | string | no |  |

Returns (top-level): `sport`, `teams`. Upstream: E34.

### `get_traded_picks` — Traded picks

Every future draft pick in a league that has changed hands: season, round, original roster (roster_id), current owner (owner_id) and previous owner.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `league_id` | string | yes | Sleeper league id (from get_user_leagues). |

Returns (top-level): `league_id`, `traded_picks`. Upstream: E11.

### `get_transactions` — Transactions

A league's transactions for a week/round: waiver claims (with FAAB bids), free-agent adds, drops, trades (incl. traded picks and FAAB) and commissioner moves, with player names and status. Optional type filter.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `league_id` | string | yes | Sleeper league id (from get_user_leagues). |
| `week` | integer | no | Week / scoring period (default: the sport's current week). NFL weeks are 1-18.; 1–30 |
| `type` | string (waiver / free_agent / trade / commissioner) | no |  |
| `status` | string (complete / failed / pending) | no |  |

Returns (top-level): `league_id`, `week`, `transactions`. Upstream: E04, E10, E13, E17.

### `get_trending_players` — Trending players

Most added or dropped players across all Sleeper leagues over the last N hours (default 24). Data from Sleeper; credit Sleeper when shown. Trends exist for nfl and nba.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `sport` | string (nfl / nba / mlb / nhl / wnba / cfb / cbb / lcs / lec / lck / cs / golf / mma / tennis) | no | Sport (default nfl). Season-long leagues exist for nfl and nba.; default "nfl" |
| `type` | string (add / drop) | no | default "add" |
| `lookback_hours` | integer | no | default 24; 1–168 |
| `limit` | integer | no | default 25; 1–200 |
| `league_id` | string | no | Optional: mark which trending players are free agents in this league; its sport is used. |

Returns (top-level): `sport`, `type`, `players`, `attribution`. Upstream: E04, E05, E17, E18.

### `get_user` — User

Look up a Sleeper user by username or user id: user_id, username, display_name, avatar URLs.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `username` | string | yes | Sleeper username or user id. |

Returns (top-level): `user_id`, `username`, `display_name`. Upstream: E01.

### `get_user_drafts` — User's drafts

All drafts a user is in for a sport and season (league drafts and mock drafts): draft_id, type, status, start time, settings.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `username` | string | yes | Sleeper username or user id. |
| `sport` | string (nfl / nba / mlb / nhl / wnba / cfb / cbb / lcs / lec / lck / cs / golf / mma / tennis) | no | Sport (default nfl). Season-long leagues exist for nfl and nba.; default "nfl" |
| `season` | string | no | Season year, e.g. "2026" (default: current). |

Returns (top-level): `user`, `sport`, `season`, `drafts`. Upstream: E01, E03, E13.

### `get_user_leagues` — User's leagues

All of a user's leagues for a sport and season (default: nfl, current season) with slots, scoring format, waivers and playoff settings. Start here to find a league_id.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `username` | string | yes | Sleeper username or user id. |
| `sport` | string (nfl / nba / mlb / nhl / wnba / cfb / cbb / lcs / lec / lck / cs / golf / mma / tennis) | no | Sport (default nfl). Season-long leagues exist for nfl and nba.; default "nfl" |
| `season` | string | no | Season year, e.g. "2026" (default: current). |

Returns (top-level): `user`, `sport`, `season`, `leagues`. Upstream: E01, E02, E13.

### `optimize_lineup` — Optimize lineup

The best legal lineup for a user's team this week (or any week) under the league's own slots and scoring, using league-scored projections. Out/IR/suspended players are benched; players whose game already started stay locked. Returns the lineup, projected total, gain over the current lineup and the exact swaps to make.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `username` | string | yes | Sleeper username or user id. |
| `league_id` | string | yes | Sleeper league id (from get_user_leagues). |
| `week` | integer | no | Week / scoring period (default: the sport's current week). NFL weeks are 1-18.; 1–30 |
| `avoid_questionable` | boolean | no | Also bench Questionable/Doubtful players.; default false |

Returns (top-level): `week`, `optimal_total`, `current_total`, `gain`, `lineup`, `changes`. Upstream: E01, E04, E05, E06, E13, E17, E21, E29.

### `preview_matchup` — Matchup preview

A user's matchup for a week: both teams' best possible lineups and current lineups with league-scored projections, the projected margin, a rough win chance, and the slot-by-slot edges.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `username` | string | yes | Sleeper username or user id. |
| `league_id` | string | yes | Sleeper league id (from get_user_leagues). |
| `week` | integer | no | Week / scoring period (default: the sport's current week). NFL weeks are 1-18.; 1–30 |

Returns (top-level): `week`, `you`, `opponent`, `projected_margin`, `win_probability`. Upstream: E01, E04, E05, E06, E07, E13, E17, E21.

### `search_players` — Search players

Find players by name (and/or position, team) in any sport: player_id, positions, team, status, injury, depth chart, age, experience. Leave query empty to list by position/team.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `query` | string | no | Name or part of a name (case and punctuation ignored). |
| `sport` | string (nfl / nba / mlb / nhl / wnba / cfb / cbb / lcs / lec / lck / cs / golf / mma / tennis) | no | Sport (default nfl). Season-long leagues exist for nfl and nba.; default "nfl" |
| `position` | string | no | Position, e.g. QB/RB/WR/TE/K/DEF (NFL), DL/LB/DB (NFL IDP), PG/SG/SF/PF/C (NBA). |
| `team` | string | no | Team abbreviation, e.g. KC |
| `active_only` | boolean | no | default true |
| `limit` | integer | no | default 10; 1–100 |

Returns (top-level): `sport`, `players`. Upstream: E13, E17, E21.

### `suggest_waivers` — Suggest waiver moves

Ranked add/drop moves for a user's team: each free agent paired with the drop that most improves the best-lineup points over the rest of the season (this week only for K and DEF, which are streamed), plus a FAAB bid suggestion in FAAB leagues. Never suggests dropping an IR or taxi player.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `username` | string | yes | Sleeper username or user id. |
| `league_id` | string | yes | Sleeper league id (from get_user_leagues). |
| `positions` | array | no | Limit to these positions (default: every position the league starts) |
| `through_week` | integer | no | Week / scoring period (default: the sport's current week). NFL weeks are 1-18.; 1–30 |
| `limit` | integer | no | default 5; 1–20 |
| `protect` | array | no | Players (ids or names) never to drop |

Returns (top-level): `week`, `moves`, `faab_remaining`. Upstream: E01, E04, E05, E06, E13, E17, E21, E29.
