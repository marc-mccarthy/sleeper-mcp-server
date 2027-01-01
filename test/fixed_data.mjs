// Cases the live data does not always contain, on made-up Sleeper replies. Always runs the local worker.
delete process.env.MCP_URL;
const NFL = "100000001", NBA = "100000002", MISSING = "100000009";
const P = (id, name, position, extra = {}) => [id, { player_id: id, full_name: name, position, fantasy_positions: [position], team: "KC", active: true, status: "Active", ...extra }];
const row = (player_id, stats, extra = {}) => ({ player_id, stats, season: "2026", week: 5, team: "KC", opponent: "LV", player: {}, ...extra });
const league = (league_id, sport, roster_positions, scoring_settings) => ({ league_id, sport, season: "2026", status: "in_season", name: sport, roster_positions, scoring_settings, settings: { leg: 5 } });
const SEEN = [];
const rosters = [{ roster_id: 1, owner_id: "1", players: ["11"], starters: ["11"], reserve: ["12"], taxi: ["13"] }];
const REPLIES = [
  [/\/state\//, { season: "2026", week: 5, leg: 5, season_type: "regular" }],
  [new RegExp(`/league/${NFL}$`), league(NFL, "nfl", ["RB", "BN"], { rush_yd: 0.1 })],
  [new RegExp(`/league/${NBA}$`), league(NBA, "nba", ["PG", "BN"], { pts: 1, bonus_pt_40p: 5, ast: 1.125 })],
  [new RegExp(`/league/${NBA}/rosters$`), [{ roster_id: 4, owner_id: "1", players: ["11", "31"], starters: ["31"] }]],
  [new RegExp(`/league/${NFL}/rosters$`), rosters],
  [/\/players\/nba\/trending\//, ["31", "32"].map((player_id, i) => ({ player_id, count: 9 - i }))],
  [/\/players\/nfl\/trending\//, ["11", "12", "13", "21"].map((player_id, i) => ({ player_id, count: 9 - i }))],
  [/\/players\/nfl$/, Object.fromEntries([P("11", "On Roster", "RB"), P("12", "On Reserve", "RB"), P("13", "On Taxi", "RB"), P("21", "Low", "RB", { search_rank: 1 }), P("22", "High", "RB", { search_rank: 9 }), P("23", "Mid Late", "RB", { search_rank: 8 }), P("24", "Mid Early", "RB", { search_rank: 2 }), P("25", "No Projection", "RB", { search_rank: 3 }), P("26", "Listed Out", "RB", { injury_status: "Out" }), P("27", "Out This Week", "RB"), P("28", "Not Active", "RB", { status: "Inactive" }), P("29", "Questionable", "RB", { injury_status: "Questionable" }), P("41", "Retired", "RB", { active: false }), P("42", "No Team", "RB", { team: null })])],
  [/\/players\/nba$/, Object.fromEntries([P("31", "Three Games", "PG"), P("32", "One Game", "PG"), P("33", "Rounded Each Game", "PG"), P("34", "Sat One Out", "PG")])],
  [/\/projections\/nfl\/2026\/5$/, [row("21", { rush_yd: 20 }), row("22", { rush_yd: 90 }), row("23", { rush_yd: 50 }), row("24", { rush_yd: 50 }), row("27", { rush_yd: 70 }, { player: { injury_status: "Out" } }), row("28", { rush_yd: 60 }), row("29", { rush_yd: 10 }, { player: { injury_status: "Questionable" } })]],
  [/\/stats\/nfl\/2026\/5$/, [row("TEAM_KC", { rush_yd: 400 }), row("21", { rush_yd: 30 })]],
  [/\/stats\/nba\/2026\/5$/, [row("31", { pts: 41, reb: 2, bonus_pt_40p: 1 }), row("31", { pts: 10, reb: 3 }, { opponent: "DEN" }), row("31", { pts: 7.5, reb: 4 }), row("32", { pts: 12, gp: 1 }), ...[1, 2, 3].map(() => row("33", { ast: 1 })), row("34", { pts: 1, gp: 1 }), row("34", { pts: 0, gp: 0 }), row("34", { pts: 1, gp: 1 })]],
];
globalThis.fetch = async (url) => {
  SEEN.push(decodeURIComponent(String(url)));
  if (String(url).includes(`/league/${MISSING}`)) return new Response("null", { status: 404 });
  const hit = REPLIES.find(([re]) => re.test(String(url).split("?")[0]));
  if (!hit) throw new Error("fixed_data: no reply for " + url);
  return new Response(JSON.stringify(hit[1]), { status: 200 });
};
const { call } = await import("./local.mjs");
let f = 0, n = 0;
const t = (name, got, want) => { n++; if (JSON.stringify(got) !== JSON.stringify(want)) { f++; console.log("FAIL", name, JSON.stringify({ got, want })); } };
const get = async (name, args) => { const r = await call(name, args); if (r.isError) throw new Error(name + ": " + r.content[0].text); return r.structuredContent; };

const fa = (await get("get_free_agents", { league_id: NFL })).players;
t("free agents: best projection first, ties by search rank, none last", fa.map((p) => [p.name, p.proj]), [["High", 9], ["Mid Early", 5], ["Mid Late", 5], ["Low", 2], ["Questionable", 1], ["No Projection", undefined]]);
t("free agents: projections are asked for the league's positions", SEEN.some((u) => u.includes("/projections/nfl/2026/5?") && u.includes("position[]=RB")), true);
const hurt = (await get("get_free_agents", { league_id: NFL, include_injured: true })).players;
t("free agents: injured and inactive players only when asked for", hurt.map((p) => p.name).filter((x) => !fa.some((p) => p.name === x)), ["Out This Week", "Not Active", "Listed Out"]);

const trend = (await get("get_trending_players", { league_id: NFL })).players;
t("trending: only a player on no roster, reserve or taxi is a free agent", trend.map((p) => [p.id, p.free_agent, p.rostered_by]), [["11", false, 1], ["12", false, 1], ["13", false, 1], ["21", true, null]]);
const hoops = await get("get_trending_players", { league_id: NBA });
t("trending: a league decides the sport", [hoops.sport, hoops.players.map((p) => [p.id, p.free_agent, p.rostered_by])], ["nba", [["31", false, 4], ["32", true, null]]]);
const lost = await call("get_trending_players", { league_id: MISSING });
t("trending: an unknown league is an error, not a league of free agents", [lost.isError, lost.content[0].text], [true, `League ${MISSING} not found`]);
t("trending without a league has no free-agent flag", (await get("get_trending_players", {})).players.some((p) => "free_agent" in p), false);

const nfl = await get("get_player_stats", { league_id: NFL, week: 5 });
t("stats: a team-total row is not a player", nfl.players.map((p) => p.id), ["21"]);
t("stats: a team-total row is not counted", nfl.total_rows, 1);

const nba = (await get("get_player_stats", { league_id: NBA, week: 5, include_stats: true })).players;
t("a week of several games: points scored per game, then added", nba.map((p) => [p.id, p.games, p.points]), [["31", 3, 63.5], ["32", 1, 12], ["33", 3, 3.39], ["34", 3, 2]]);
t("a week of several games: every stat is added", nba[0].stats, { pts: 58.5, reb: 9, bonus_pt_40p: 1, gp: 3 });
t("a week of one game: its own stats", nba[1].stats, { pts: 12, gp: 1 });
t("a week of several games: Sleeper's own games-played count is kept", nba[3].stats.gp, 2);
t("a week of several games: each opponent once", nba[0].opp, "LV, DEN");

console.log(`fixed data: ${n - f} passed, ${f} failed`);
if (f) process.exit(1);
