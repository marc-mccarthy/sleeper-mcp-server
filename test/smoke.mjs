import { call, modern } from "./local.mjs";
const U="BangGoBoom", L="1389752965882998784", NBA="1404691740555841536";
const cases = [
 ["get_sport_state",{}],["get_sport_state",{sport:"nba"}],["get_sport_state",{sport:"golf"}],["get_user",{username:U}],
 ["get_user_leagues",{username:U}],["get_user_leagues",{username:U,sport:"nba"}],["get_user_drafts",{username:U}],
 ["get_league",{league_id:L}],["get_league",{league_id:NBA}],["get_league_users",{league_id:L}],["get_rosters",{league_id:L}],["get_rosters",{league_id:NBA}],
 ["get_my_roster",{username:U,league_id:L}],["get_matchups",{league_id:L}],["get_matchups",{league_id:NBA}],["get_matchup",{username:U,league_id:L}],
 ["get_playoff_bracket",{league_id:L}],["get_transactions",{league_id:L,week:8}],["get_transactions",{league_id:NBA,week:1}],["get_traded_picks",{league_id:L}],["get_drafts",{league_id:L}],
 ["search_players",{query:"mahomes"}],["search_players",{query:"curry",sport:"nba"}],["search_players",{query:"scheffler",sport:"golf"}],["search_players",{position:"K",team:"KC"}],
 ["get_player",{player_id:"4046"}],["get_player",{player_id:"KC"}],["get_player",{player_id:"1085",sport:"nba"}],["get_player_news",{player_id:"4046"}],
 ["get_trending_players",{}],["get_trending_players",{sport:"nba",type:"drop",league_id:NBA}],["get_trending_players",{league_id:L,limit:5}],
 ["get_projections",{league_id:L,position:"WR",limit:5}],["get_projections",{preset:"ppr",position:"QB",limit:3}],["get_projections",{sport:"nba",limit:3}],["get_projections",{league_id:NBA,limit:3}],["get_projections",{whole_season:true,position:"RB",limit:3}],
 ["get_player_stats",{league_id:L,week:8,limit:3}],["get_player_stats",{sport:"nhl",date:"2026-11-07",limit:3}],["get_player_stats",{sport:"mlb",season:"2026",whole_season:true,limit:3}],["get_player_stats",{sport:"golf",date:"2026-11-08",limit:3}],
 ["get_player_history",{player_id:"4046",season:"2025"}],["get_player_history",{player_id:"4046",kind:"projections",league_id:L}],
 ["get_free_agents",{league_id:L,position:"K",limit:5}],["get_free_agents",{league_id:L,limit:5}],["get_free_agents",{league_id:NBA,limit:5}],
 ["get_schedule",{week:9}],["get_schedule",{sport:"nba",team:"LAL"}],["get_scores",{}],["get_scores",{sport:"nfl",week:9}],["get_scores",{sport:"clubsoccer",date:"2026-11-08"}],["get_scores",{sport:"tennis",date:"2026-11-08"}],
 ["get_teams",{team:"KC"}],["get_teams",{sport:"nhl"}],["get_player_research",{limit:3}],["get_player_research",{sport:"nba",limit:3}],["get_competitions",{}],["get_competitions",{sport:"intlsoccer"}],
];
let bad=0;
const res = await Promise.all(cases.map(async ([t,a])=>{const t0=Date.now();const r=await call(t,a);return [t,a,r,Date.now()-t0];}));
for (const [t,a,r,ms] of res){const s=r.structuredContent;const txt=r.isError?r.content[0].text:JSON.stringify(s).slice(0,230);if(r.isError)bad++;console.log(r.isError?"ERR":"ok ",ms+"ms",t,JSON.stringify(a),"=>",txt);}
const d = await modern("draft"); 
const dr=(await call("get_drafts",{league_id:L})).structuredContent.drafts[0];
for (const [t,a] of [["get_draft",{draft_id:dr.draft_id}],["get_draft_picks",{draft_id:dr.draft_id,limit:3}]]){const r=await call(t,a);if(r.isError)bad++;console.log(r.isError?"ERR":"ok ",t,JSON.stringify(r.structuredContent||r.content).slice(0,300));}
console.log("errors:",bad);
if (bad) process.exitCode = 1;
