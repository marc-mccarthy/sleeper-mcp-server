// Advice-tool checks: optimality by brute force, legality, consistency, error handling, prompts
import { call, modern, legacy } from "./local.mjs";
const SLOT = { QB:["QB"],RB:["RB"],WR:["WR"],TE:["TE"],K:["K"],DEF:["DEF"],DL:["DL"],LB:["LB"],DB:["DB"],FLEX:["RB","WR","TE"],SUPER_FLEX:["QB","RB","WR","TE"],REC_FLEX:["WR","TE"],WRRB_FLEX:["RB","WR"],IDP_FLEX:["DL","LB","DB"],
  PG:["PG"],SG:["SG"],SF:["SF"],PF:["PF"],C:["C"],G:["PG","SG"],F:["SF","PF"],UTIL:["PG","SG","SF","PF","C"] };
let f = 0, n = 0; const t = (name, c, info) => { n++; if (!c) { f++; console.log("FAIL", name, JSON.stringify(info ?? "").slice(0, 300)); } };
const r2 = (x) => Math.round(x * 100) / 100;
// independent exact check: scipy linear_sum_assignment (test/lineup_check.py)
import { execFileSync } from "child_process"; import fs from "fs";
const CASES = [];
function brute(slots, pool) { CASES.push({ slots, pool }); return null; }
const LEAGUES = (process.env.LEAGUES || "1389752965882998784,1355020740948168704,1355657941528633344,1389357398832975872,1389708150566846464,1404691740555841536").split(",");
for (const L of LEAGUES) {
  const lg = (await call("get_league", { league_id: L })).structuredContent;
  const ro = (await call("get_rosters", { league_id: L })).structuredContent.rosters;
  const games = lg.sport === "nfl" ? (await call("get_scores", { sport: "nfl", season: lg.season, week: lg.current_leg || 1 })).structuredContent.games : [];
  const started = new Set(games.filter((g) => g.is_over || ["in_progress", "complete"].includes(g.status)).flatMap((g) => [g.home.team, g.away.team]));
  for (const week of [undefined, (lg.current_leg || 1) + 1]) {
    const res = await Promise.all(ro.map((r) => call("optimize_lineup", { username: r.owner_id, league_id: L, ...(week ? { week } : {}) })));
    res.forEach((x, i) => {
      if (x.isError) { t("optimize ok " + L, false, x.content[0].text); return; }
      const o = x.structuredContent; const lu = o.lineup; const ids = lu.filter((e) => e.id).map((e) => e.id);
      t("no duplicates", new Set(ids).size === ids.length, ids);
      t("slots match league", lu.map((e) => e.slot).join() === lg.starting_slots.join(), [lu.map((e) => e.slot), lg.starting_slots]);
      t("legal slots", lu.every((e) => !e.id || e.positions.some((p) => (SLOT[e.slot] || [e.slot]).includes(p))), lu);
      t("no Out/IR starters (unless locked)", lu.every((e) => e.locked || !e.id || !["Out", "IR", "Sus", "Suspended", "PUP", "NA"].includes(e.injury)), lu.filter((e) => ["Out","IR"].includes(e.injury)));
      t("total = sum", Math.abs(o.optimal_total - r2(lu.reduce((a, e) => a + (e.proj && !["Out","IR","Sus","Suspended","PUP","NA","DNR","COV"].includes(e.injury) ? e.proj : 0), 0))) < 0.02 || lu.some((e) => e.locked), [o.optimal_total]);
      const gone = (p) => o.week === lg.current_leg && started.has(p.team);
      t("no player whose game has started is moved in", lu.every((e) => !e.id || e.locked || !gone(e)), lu.filter((e) => e.id && !e.locked && gone(e)));
      t("optimal >= current", o.optimal_total + 0.01 >= o.current_total, [o.optimal_total, o.current_total]);
      t("gain = optimal - current", Math.abs(o.gain - r2(o.optimal_total - o.current_total)) < 0.02);
      if (!lu.some((e) => e.locked)) {
        const pool = [...lu.filter((e) => e.id), ...o.bench.filter((p) => !gone(p))].map((p) => ({ positions: p.positions, proj: p.proj && !["Out","IR","Sus","Suspended","PUP","NA","DNR","COV"].includes(p.injury) ? p.proj : 0 }));
        brute(lg.starting_slots, pool.filter((p) => p.proj > 0)); CASES[CASES.length - 1].got = o.optimal_total; CASES[CASES.length - 1].tag = L + " r" + ro[i].roster_id + " w" + o.week;
      }
    });
  }
}
fs.writeFileSync("test/_lineups.json", JSON.stringify({ SLOT, CASES }));
const chk = JSON.parse(execFileSync("python3", ["-I", "test/lineup_check.py", "test/_lineups.json"]).toString());
for (const c of chk) t("exact optimal (scipy) " + c.tag, Math.abs(c.exact - c.got) < 0.02, [c.exact, c.got]);
t("lineups checked", chk.length >= 50, chk.length);
const U = "BangGoBoom", L = "1389752965882998784";
// preview
const pv = (await call("preview_matchup", { username: U, league_id: L, week: 10 })).structuredContent;
t("preview margin", pv.opponent && Math.abs(pv.projected_margin - r2(pv.you.best_projected - pv.opponent.current_projected)) < 0.02, pv.projected_margin);
t("preview prob range/direction", pv.win_probability > 0 && pv.win_probability < 1 && (pv.win_probability > 0.5) === (pv.projected_margin > 0), [pv.win_probability, pv.projected_margin]);
// ROS
const ros = (await call("get_ros_projections", { league_id: L, position: "RB", limit: 5 })).structuredContent;
t("ros sorted & sums", ros.players.every((p, i) => (i === 0 || ros.players[i - 1].total >= p.total) && Math.abs(p.total - r2(p.per_week.reduce((a, x) => a + x.proj, 0))) < 0.02), ros.players.map((p) => p.total));
t("ros weeks contiguous", ros.weeks.every((w, i) => i === 0 || w === ros.weeks[i - 1] + 1) && ros.weeks[ros.weeks.length - 1] === 17, ros.weeks);
// compare
const cp = (await call("compare_players", { players: ["Patrick Mahomes", "Josh Allen", "4881"], league_id: L })).structuredContent;
t("compare rows", cp.players.length === 3 && cp.players[2].id === "4881", cp.players.map((p) => p.id));
t("compare best", cp.best_rest_of_season === [...cp.players].sort((a, b) => b.rest_of_season.proj - a.rest_of_season.proj)[0].name);
// trade
const tr = (await call("analyze_trade", { username: U, league_id: L, give: ["Christian McCaffrey"], get: ["Jahmyr Gibbs"] })).structuredContent;
t("trade sums", Math.abs(tr.you.lineup_points_change - r2(tr.you.per_week.reduce((a, x) => a + x.change, 0))) < 0.05 && Math.abs(tr.partner.lineup_points_change - r2(tr.partner.per_week.reduce((a, x) => a + x.change, 0))) < 0.05);
t("trade mirror", tr.you.send[0].id === tr.partner.receive[0].id && tr.you.receive[0].id === tr.partner.send[0].id);
t("trade verdict sign", (tr.you.lineup_points_change > 2) === /Good for you|Win-win/.test(tr.verdict), tr.verdict);
let e = await call("analyze_trade", { username: U, league_id: L, give: ["Josh Allen"], get: ["Jahmyr Gibbs"] }); t("trade: not your player -> error", e.isError && /Not on your roster/.test(e.content[0].text), e.content);
e = await call("analyze_trade", { username: U, league_id: L, give: ["Christian McCaffrey"], get: ["Jahmyr Gibbs", "Josh Allen"] }); t("trade: two partners -> error", e.isError, e.content);
// waivers
const ro = (await call("get_rosters", { league_id: L })).structuredContent.rosters; const taken = new Set(ro.flatMap((r) => [...r.starters, ...r.bench, ...r.reserve, ...r.taxi].map((p) => p.id))); const me = ro.find((r) => r.owner === U);
for (const wk of [9, 10]) {
  const wv = (await call("suggest_waivers", { username: U, league_id: L, through_week: 17, limit: 10, ...(wk === 9 ? { positions: ["K", "DEF", "WR", "RB", "TE", "QB"] } : {}) })).structuredContent;
  t("waivers: adds are free agents", wv.moves.every((m) => !taken.has(m.add.id)), wv.moves.map((m) => m.add.name));
  t("waivers: drops are mine, not IR/taxi", wv.moves.every((m) => !m.drop || [...me.starters, ...me.bench].some((p) => p.id === m.drop.id)), wv.moves.map((m) => m.drop && m.drop.name));
  t("waivers: positive gains, sorted", wv.moves.every((m, i) => m.lineup_gain > 0 && (i === 0 || wv.moves[i - 1].lineup_gain >= m.lineup_gain)));
  t("waivers: bids within budget", wv.moves.every((m) => m.faab_bid == null || (m.faab_bid >= 0 && m.faab_bid <= wv.faab_remaining)));
  t("waivers: no player twice", new Set(wv.moves.map((m) => m.add.id)).size === wv.moves.length && new Set(wv.moves.filter((m) => m.drop).map((m) => m.drop.id)).size === wv.moves.filter((m) => m.drop).length);
  t("waivers: empty -> note", wv.moves.length > 0 || typeof wv.note === "string");
}
// waivers on a league where the user has bye-week holes (other managers)
let anyMoves = 0; for (const r of ro) { const wv = (await call("suggest_waivers", { username: r.owner_id, league_id: L, limit: 3 })).structuredContent; anyMoves += wv.moves.length; if (wv.moves[0]) { const prot = (await call("suggest_waivers", { username: r.owner_id, league_id: L, limit: 3, protect: wv.moves.filter((m) => m.drop).map((m) => m.drop.id) })).structuredContent; t("protect respected", prot.moves.every((m) => !m.drop || !wv.moves.some((x) => x.drop && x.drop.id === m.drop.id)), prot.moves.map((m) => m.drop && m.drop.name)); } }
t("waivers find moves somewhere in league", anyMoves > 0, anyMoves);
// streamer drop must not cost more over the season than it gains
for (const r of ro) { const wv = (await call("suggest_waivers", { username: r.owner_id, league_id: L, limit: 5 })).structuredContent; for (const m of wv.moves) if (m.streaming && m.drop) { const lu = (await call("optimize_lineup", { username: r.owner_id, league_id: L, week: wv.week + 1 })).structuredContent; t("streamer never drops a next-week starter " + m.drop.name, !lu.lineup.some((e) => e.id === m.drop.id) || m.lineup_gain > 0, [m.drop.name, m.lineup_gain]); } }
const tr1 = (await call("analyze_trade", { username: U, league_id: L, give: ["Patrick Mahomes"], get: ["Josh Allen"] })).structuredContent; t("1-for-1 trade: no roster-size warning", !tr1.warnings.some((w) => /drop/.test(w)), tr1.warnings);
const rosO = (await call("get_ros_projections", { league_id: L, position: "QB", limit: 5 })).structuredContent.players; t("ros owner names", rosO.every((p) => p.free_agent || p.owner), rosO.map((p) => p.owner));
const cpw = (await call("compare_players", { players: ["Patrick Mahomes", "Josh Allen"], league_id: L })).structuredContent; t("compare week consistent", cpw.week === cpw.players[0].this_week.week, [cpw.week, cpw.players[0].this_week.week]);
// prompts
let p = await modern("prompts/list"); t("prompts list", p.json.result.prompts.length === 3 && p.json.result.ttlMs >= 0 && p.json.result.resultType === "complete", p.json);
p = await modern("prompts/get", { name: "weekly_checkup", arguments: { username: U } }); t("prompt get", /optimize_lineup/.test(p.json.result.messages[0].content.text) && p.json.result.resultType === "complete", p.json);
p = await modern("prompts/get", { name: "nope", arguments: {} }); t("unknown prompt -> -32602", p.json.error && p.json.error.code === -32602, p.json);
p = await modern("prompts/get", { name: "trade_check", arguments: { username: U } }); t("missing prompt arg -> -32602", p.json.error && p.json.error.code === -32602, p.json);
p = await legacy("prompts/list"); t("legacy prompts list", p.json.result.prompts.length === 3 && p.json.result.ttlMs === undefined);
const d = (await modern("server/discover")).json.result; t("discover advertises prompts", d.capabilities.prompts !== undefined);
console.log(`advice: ${n - f}/${n} passed`); process.exit(f ? 1 : 0);
