// every tool's structuredContent must validate against its outputSchema (MUST in the spec)
import { modern, call } from "./local.mjs";
import Ajv2020 from "ajv/dist/2020.js";
const ajv = new Ajv2020({ strict: false, allErrors: true });
const tools = Object.fromEntries((await modern("tools/list")).json.result.tools.map((t) => [t.name, t]));
const U="BangGoBoom", L="1389752965882998784", NBA="1404691740555841536";
const cases = JSON.parse(process.env.CASES || "null") || [
 ["get_sport_state",{}],["get_sport_state",{sport:"mma"}],["get_sport_state",{sport:"cs"}],["get_user",{username:U}],["get_user_leagues",{username:U}],["get_user_leagues",{username:U,sport:"golf"}],["get_user_drafts",{username:U,sport:"nba"}],
 ["get_league",{league_id:L}],["get_league_users",{league_id:NBA}],["get_rosters",{league_id:NBA,week:2}],["get_my_roster",{username:U,league_id:L,week:3}],["get_matchups",{league_id:L,week:1}],["get_matchup",{username:U,league_id:NBA}],
 ["get_playoff_bracket",{league_id:L,bracket:"losers"}],["get_transactions",{league_id:L,week:3,type:"trade"}],["get_traded_picks",{league_id:NBA}],["get_drafts",{league_id:NBA}],
 ["search_players",{query:"jefferson",position:"WR"}],["search_players",{sport:"nhl",query:"mcdavid"}],["search_players",{sport:"lck",query:"faker"}],["get_player",{player_id:"4046"}],["get_player",{player_id:"1658",sport:"nba"}],["get_player_news",{player_id:"4046",limit:2}],["get_player_news",{player_id:"1085",sport:"nba"}],
 ["get_trending_players",{type:"drop",limit:3}],["get_projections",{position:"K",limit:3}],["get_projections",{sport:"mlb"}],["get_projections",{player_ids:["4046","4984"]}],["get_player_stats",{week:1,position:"DEF",limit:3}],["get_player_stats",{sport:"cbb",date:"2026-11-07",limit:2}],["get_player_stats",{sport:"clubsoccer",date:"2026-11-08",limit:2}],
 ["get_player_history",{player_id:"1085",sport:"nba"}],["get_player_history",{player_id:"4046",season:"2019"}],["get_free_agents",{league_id:L,position:"DEF",limit:3}],["get_free_agents",{league_id:NBA,position:"C",limit:3,include_injured:true}],
 ["get_schedule",{sport:"nfl",season_type:"post",season:"2025"}],["get_schedule",{sport:"nhl",week:5}],["get_scores",{sport:"nba"}],["get_scores",{sport:"golf",date:"2026-11-08"}],["get_teams",{}],["get_teams",{sport:"cfb",team:"ALA"}],
 ["get_player_research",{player_ids:["4046"]}],["get_competitions",{}],["optimize_lineup",{username:U,league_id:L}],["optimize_lineup",{username:U,league_id:L,week:10,avoid_questionable:true}],["preview_matchup",{username:U,league_id:L}],["get_ros_projections",{league_id:NBA,position:"C",limit:3}],["compare_players",{players:["4046","KC"],league_id:L}],["compare_players",{players:["Ja'Marr Chase","Justin Jefferson"]}],["analyze_trade",{username:U,league_id:L,give:["Drake London"],get:["Puka Nacua"]}],["suggest_waivers",{username:U,league_id:L,positions:["K","DEF"]}],["suggest_waivers",{username:"1005573928762339328",league_id:NBA,limit:3}],["get_depth_chart",{team:"KC"}],["get_depth_chart",{sport:"nba",team:"lal"}],["get_draft",{draft_id:"1389752965882998785"}],["get_draft_picks",{draft_id:"1389752965882998785",limit:2}],
];
let bad = 0, errs = 0;
const res = await Promise.all(cases.map(async ([n, a]) => [n, a, await call(n, a)]));
for (const [n, a, r] of res) {
  if (r.isError) { errs++; console.log("TOOL ERROR", n, JSON.stringify(a), r.content[0].text); continue; }
  const v = ajv.compile(tools[n].outputSchema);
  if (!v(r.structuredContent)) { bad++; console.log("SCHEMA FAIL", n, JSON.stringify(a), JSON.stringify(v.errors).slice(0, 300)); }
}
const covered = new Set(cases.map((c) => c[0])); const missing = Object.keys(tools).filter((t) => !covered.has(t));
console.log(`schema: ${cases.length} calls, ${bad} schema failures, ${errs} tool errors, tools not covered: ${missing.join(",") || "none"}`);
process.exit(bad || missing.length ? 1 : 0);
