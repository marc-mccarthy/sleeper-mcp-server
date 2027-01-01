// Unofficial MCP server for Sleeper (read-only, all sports). Streamable HTTP at POST /mcp.
// Speaks MCP 2026-07-28 (stateless, per-request _meta, server/discover) and the legacy
// initialize-based revisions 2025-11-25, 2025-06-18, 2025-03-26 and 2024-11-05.
// Not affiliated with or endorsed by Sleeper. Data: api.sleeper.app (official, documented) and
// api.sleeper.com (used by the Sleeper app, undocumented). Every point total is scored with the
// league's own scoring_settings when a league_id is given.
import { AsyncLocalStorage } from "node:async_hooks";
const VERSION = "3.2.0";
const NAME = "sleeper";
const MODERN = ["2026-07-28"];
const LEGACY = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const SUPPORTED = [...MODERN, ...LEGACY];
const V1 = "https://api.sleeper.app/v1";
const APP = "https://api.sleeper.app";
const COM = "https://api.sleeper.com";
const CDN = "https://sleepercdn.com";
// sports Sleeper answers /state and /players for
const SPORTS = ["nfl", "nba", "mlb", "nhl", "wnba", "cfb", "cbb", "lcs", "lec", "lck", "cs", "golf", "mma", "tennis"];
const SCORE_SPORTS = [...SPORTS, "clubsoccer", "intlsoccer"];
const LEAGUE_SPORTS = ["nfl", "nba"]; // sports Sleeper runs season-long leagues for (others return [])
const INSTRUCTIONS = "Unofficial, read-only Sleeper fantasy data for every sport Sleeper covers (default sport: nfl). " +
	"Start from a username: get_user_leagues -> league_id. For decisions use optimize_lineup, preview_matchup, suggest_waivers, analyze_trade and compare_players (all league-scored, deterministic); for raw data use get_league / get_my_roster / get_matchup / get_free_agents. " +
	"Projections and points are scored with the league's own scoring_settings whenever league_id is given. " +
	"Sleeper has no public write API, so lineups, waiver claims, trades and chat must be done in the Sleeper app. " +
	"Trending data comes from Sleeper; credit Sleeper when you show it.";

// ---------- positions ----------
const NFL_OFF = ["QB", "RB", "WR", "TE", "K", "DEF"];
const NFL_IDP = ["DL", "LB", "DB"];
const NFL_ALL = [...NFL_OFF, ...NFL_IDP];
const IDP_MAP = { DE: "DL", DT: "DL", NT: "DL", DL: "DL", LB: "LB", ILB: "LB", OLB: "LB", MLB: "LB", CB: "DB", S: "DB", SS: "DB", FS: "DB", DB: "DB" };
const RAWPOS = { QB: ["QB"], RB: ["RB"], WR: ["WR"], TE: ["TE"], K: ["K"], DEF: ["DEF"], DL: ["DL", "DE", "DT"], LB: ["LB"], DB: ["DB", "CB", "S"] };
const SLOT_OK = {
	nfl: {
		QB: ["QB"], RB: ["RB"], WR: ["WR"], TE: ["TE"], K: ["K"], DEF: ["DEF"], DL: ["DL"], LB: ["LB"], DB: ["DB"],
		FLEX: ["RB", "WR", "TE"], SUPER_FLEX: ["QB", "RB", "WR", "TE"], REC_FLEX: ["WR", "TE"], WRRB_FLEX: ["RB", "WR"], IDP_FLEX: ["DL", "LB", "DB"],
	},
	nba: { PG: ["PG"], SG: ["SG"], SF: ["SF"], PF: ["PF"], C: ["C"], G: ["PG", "SG"], F: ["SF", "PF"], UTIL: ["PG", "SG", "SF", "PF", "C"] },
};
const NON_SLOTS = ["BN", "IR", "TAXI"];
const BAD_STATUS = ["Out", "IR", "PUP", "Sus", "Suspended", "NA", "DNR", "COV", "OFS", "INJ"];
function positionsOf(p, sport) {
	const raw = p.fantasy_positions && p.fantasy_positions.length ? p.fantasy_positions : p.position ? [p.position] : [];
	if (sport !== "nfl") return [...new Set(raw)];
	const s = new Set();
	for (const x of raw) { if (NFL_OFF.includes(x)) s.add(x); else if (IDP_MAP[x]) s.add(IDP_MAP[x]); }
	return [...s];
}
function slotTable(sport, slots) {
	const base = SLOT_OK[sport] || {};
	const out = {};
	for (const sl of new Set(slots || [])) if (!NON_SLOTS.includes(sl)) out[sl] = base[sl] || [sl];
	return out;
}
function leaguePositions(L) { // positions a league can start (NFL: drives the projection position filter)
	const s = new Set();
	for (const ok of Object.values(slotTable(L.sport, L.roster_positions))) for (const x of ok) s.add(x);
	return [...s];
}

// ---------- outbound HTTP: edge cache + per-request limiter + one retry ----------
// Module-level caches hold resolved data only, never promises: Workers cancels a request that awaits
// a promise settled by another request, and that request then hangs until the runtime kills it.
// Anything that holds promises (limiter queue, in-flight loads) lives in the per-request scope.
const scope = new AsyncLocalStorage();
const newScope = () => ({ inflight: 0, waiters: [], loads: new Map() });
const MAX_INFLIGHT = 6; // Workers' simultaneous open connections per request
async function slot(s) { if (s.inflight < MAX_INFLIGHT) { s.inflight++; return; } await new Promise((r) => s.waiters.push(r)); }
// Hand the slot straight to the next waiter so a new caller cannot take it in between.
function release(s) { const w = s.waiters.shift(); if (w) w(); else s.inflight--; }
class UpstreamError extends Error { constructor(msg, status) { super(msg); this.status = status; } }
async function get(url, ttl, opts) {
	const s = scope.getStore();
	if (!s) return fetchJson(url, ttl, opts);
	await slot(s);
	try { return await fetchJson(url, ttl, opts); } finally { release(s); }
}
async function fetchJson(url, ttl, { allowEmpty = true } = {}) {
	for (let attempt = 0; ; attempt++) {
		let res;
		try { res = await fetch(url, { headers: { "User-Agent": "sleeper-mcp/" + VERSION, Accept: "application/json" }, cf: { cacheTtl: ttl, cacheEverything: true } }); }
		catch (e) { if (attempt < 1) { await sleep(400); continue; } throw new UpstreamError("Could not reach Sleeper (" + short(url) + ")", 0); }
		if (res.status === 404) return null;
		if ((res.status === 429 || res.status >= 500) && attempt < 1) { await sleep(res.status === 429 ? 1500 : 500); continue; }
		if (res.status === 429) throw new UpstreamError("Sleeper is rate-limiting requests right now (HTTP 429). Try again in a minute.", 429);
		if (!res.ok) throw new UpstreamError("Sleeper " + short(url) + " returned HTTP " + res.status, res.status);
		const t = await res.text();
		if (!t) return allowEmpty ? null : [];
		try { return JSON.parse(t); } catch { throw new UpstreamError("Sleeper " + short(url) + " returned a non-JSON response", res.status); }
	}
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const short = (u) => u.replace(/^https:\/\/[^/]+/, "");
const v1 = (path, ttl = 30) => get(V1 + path, ttl);

// ---------- players (per sport, compact, small LRU, one load per request) ----------
const KEEP = ["player_id", "full_name", "first_name", "last_name", "position", "fantasy_positions", "team", "status", "active", "injury_status", "injury_body_part", "injury_notes", "injury_start_date", "search_rank", "age", "years_exp", "depth_chart_position", "depth_chart_order", "college", "number", "height", "weight", "birth_date"];
const pcache = new Map(); // sport -> {at, data}
const BIG_SPORTS = ["clubsoccer", "intlsoccer"]; // 19 MB+ maps: never loaded whole
async function players(sport = "nfl") {
	if (BIG_SPORTS.includes(sport)) throw new Error("The " + sport + " player list is too large to search here; use get_player with a player_id.");
	const c = pcache.get(sport);
	if (c && Date.now() - c.at < 12 * 3600e3) return c.data;
	const s = scope.getStore();
	if (!s) return loadPlayers(sport);
	if (!s.loads.has(sport)) s.loads.set(sport, loadPlayers(sport).finally(() => s.loads.delete(sport)));
	return s.loads.get(sport);
}
async function loadPlayers(sport) {
	const raw = (await v1("/players/" + sport, 86400)) || {};
	const out = {};
	for (const id in raw) { const p = raw[id]; if (!p) continue; const q = {}; for (const k of KEEP) if (p[k] != null) q[k] = p[k]; if (!q.player_id) q.player_id = id; out[id] = q; }
	pcache.delete(sport); pcache.set(sport, { at: Date.now(), data: out });
	while (pcache.size > 3) pcache.delete(pcache.keys().next().value);
	return out;
}
function nameOf(p) { return p.full_name || [p.first_name, p.last_name].filter(Boolean).join(" ") || null; }
function headshots(sport, p) {
	if (sport !== "nfl") return {};
	if (p.position === "DEF" || /^[A-Z]{2,3}$/.test(p.player_id)) return { logo_url: `${CDN}/images/team_logos/nfl/${String(p.player_id).toLowerCase()}.png` };
	return { headshot_url: `${CDN}/content/nfl/players/${p.player_id}.jpg`, headshot_thumb_url: `${CDN}/content/nfl/players/thumb/${p.player_id}.jpg` };
}
function label(P, id, wk, sport = "nfl") {
	const p = P[id];
	if (!p) return { id: String(id), name: id === "0" ? null : String(id), empty: id === "0" ? true : undefined };
	const d = wk && wk[id];
	const inj = d && d.injury !== undefined ? d.injury : p.injury_status || null;
	const pos = positionsOf(p, sport);
	return { id: String(p.player_id), name: nameOf(p), pos: pos[0] || p.position || null, positions: pos, team: p.team || null, injury: inj || undefined, status: p.status || undefined, proj: d ? d.pts : undefined, opp: d ? d.opp : undefined, games: d && d.games > 1 ? d.games : undefined };
}

// ---------- state, seasons ----------
async function sportState(sport = "nfl") { return (await v1("/state/" + sport, 300)) || null; }
async function seasonWeek(sport, season, week) {
	const st = (await sportState(sport)) || {};
	const off = st.season_type === "pre" || st.season_type === "off";
	const s = String(season || (off ? st.league_season || st.season : st.season) || new Date().getUTCFullYear());
	return { season: s, week: week || Math.max(1, st.leg || st.week || 1), st };
}

// ---------- stat rows (projections / stats) ----------
const rowCache = new Map();
function rowsUrl(kind, sport, season, week, positions, seasonType) {
	const base = `${COM}/${kind === "proj" ? "projections" : "stats"}/${sport}/${season}${week ? "/" + week : ""}?season_type=${seasonType || "regular"}`;
	if (sport !== "nfl") return base;
	const raw = [...new Set((positions && positions.length ? positions : NFL_OFF).flatMap((x) => RAWPOS[x] || [x]))];
	return base + "&" + raw.map((p) => "position[]=" + encodeURIComponent(p)).join("&");
}
function compactRow(r) { // drop the bulky nested player/metadata objects; keep what scoring and labels use
	if (!r || !r.player_id) return null;
	const pl = r.player || {};
	return { player_id: r.player_id, stats: r.stats || null, opponent: r.opponent || null, team: r.team || null, week: r.week ?? null, date: r.date || null, season: r.season || null, game_id: r.game_id || null, player: { injury_status: pl.injury_status ?? null, first_name: pl.first_name, last_name: pl.last_name, position: pl.position, fantasy_positions: pl.fantasy_positions } };
}
async function rawRows(url, ttl) {
	const hit = rowCache.get(url); if (hit && Date.now() - hit.at < ttl * 1000) return hit.rows;
	const r = await get(url, ttl);
	const rows = Array.isArray(r) ? r.map(compactRow).filter(Boolean) : [];
	if (url.includes("/projections/nfl/")) for (const x of rows) x.stats = fixFirstDowns(x.stats, x.player.position);
	rowCache.delete(url); rowCache.set(url, { at: Date.now(), rows }); if (rowCache.size > 24) rowCache.delete(rowCache.keys().next().value);
	return rows;
}
// Sleeper projects NFL first downs as exactly yards/10; actual 2023-25 Sleeper stats run about half that, per position.
const FD_PER_YD = { pass_fd: ["pass_yd", { _: 0.0414 }], rush_fd: ["rush_yd", { QB: 0.0729, RB: 0.0483, WR: 0.0706, _: 0.0533 }], rec_fd: ["rec_yd", { RB: 0.0495, WR: 0.0437, TE: 0.0484, _: 0.0455 }] };
const FD_BONUS = { QB: "bonus_fd_qb", RB: "bonus_fd_rb", WR: "bonus_fd_wr", TE: "bonus_fd_te" };
function fixFirstDowns(stats, pos) {
	if (!stats) return stats;
	const out = { ...stats };
	for (const [fd, [yd, rate]] of Object.entries(FD_PER_YD)) {
		const y = stats[yd], f = stats[fd];
		if (typeof y === "number" && typeof f === "number" && Math.abs(f - y / 10) <= 0.011) out[fd] = Math.round(y * (rate[pos] ?? rate._) * 1000) / 1000;
	}
	const n = (out.rec_fd || 0) + (out.rush_fd || 0) + (out.pass_fd || 0);
	if (FD_BONUS[pos] && out[FD_BONUS[pos]] == null && n) out[FD_BONUS[pos]] = Math.round(n * 1000) / 1000;
	return out;
}
function scoreStats(stats, ss) {
	if (!stats) return null;
	let pts = 0;
	for (const k in ss) { const v = stats[k]; if (typeof v === "number") pts += v * ss[k]; }
	return Math.round(pts * 100) / 100;
}
const PRESET = { half_ppr: "pts_half_ppr", ppr: "pts_ppr", std: "pts_std" };
function presetPts(stats, preset, sport) {
	if (!stats) return null;
	const k = PRESET[preset || "half_ppr"];
	if (typeof stats[k] === "number") return stats[k];
	if (sport !== "nfl" && typeof stats.pts_std === "number") return stats.pts_std;
	if (sport !== "nfl" && typeof stats.pts_std_dfs === "number") return stats.pts_std_dfs;
	return null;
}
// Some sports (NBA, NHL, MLB...) return one row per game in a week: group rows by player.
// Points are scored per game and summed, so per-game bonuses (double-double, 40+ pts) count correctly.
function groupRows(rows) {
	const by = new Map();
	for (const r of rows) { if (!r || !r.stats || !r.player_id) continue; const id = String(r.player_id); const g = by.get(id); if (g) g.push(r); else by.set(id, [r]); }
	return by;
}
function sumStats(list) {
	if (list.length === 1) return list[0].stats;
	const out = {};
	for (const r of list) for (const [k, v] of Object.entries(r.stats)) if (typeof v === "number") out[k] = Math.round(((out[k] || 0) + v) * 1000) / 1000;
	out.gp = out.gp || list.length;
	return out;
}
function pointsOf(list, ss, preset, sport) {
	let t = 0, any = false;
	for (const r of list) { const v = ss ? scoreStats(r.stats, ss) : presetPts(r.stats, preset, sport); if (v != null) { t += v; any = true; } }
	return any ? Math.round(t * 100) / 100 : null;
}
const oppOf = (list) => [...new Set(list.map((r) => r.opponent).filter(Boolean))].join(", ") || null;
// projections or stats for a week keyed by player_id; points computed lazily
async function weekData(kind, sport, season, week, ss, preset, positions, seasonType) {
	const rows = await rawRows(rowsUrl(kind, sport, season, week, positions, seasonType), kind === "proj" ? 300 : 120);
	const byId = groupRows(rows);
	const memo = new Map();
	const view = (id) => {
		if (memo.has(id)) return memo.get(id);
		const list = byId.get(id); let v;
		if (list) { const last = list[list.length - 1]; v = { pts: pointsOf(list, ss, preset, sport), stats: sumStats(list), games: list.length, opp: oppOf(list), injury: last.player ? last.player.injury_status || null : undefined, team: last.team || null }; }
		memo.set(id, v); return v;
	};
	return { ids: () => [...byId.keys()], get: view, has: (id) => byId.has(id) };
}
const wkProxy = (wd) => new Proxy({}, { get: (_, id) => (typeof id === "string" ? wd.get(id) : undefined) });

// ---------- league helpers ----------
const ID_RE = /^\d{6,25}$/;
function needId(v, what) { if (!ID_RE.test(String(v))) throw new Error(what + " must be a numeric Sleeper id (got \"" + v + "\")"); }
async function league(league_id) {
	needId(league_id, "league_id");
	const L = await v1("/league/" + league_id, 60);
	if (!L) throw new Error("League " + league_id + " not found");
	return L;
}
async function user(username) {
	const q = String(username || "").trim();
	if (!q) throw new Error("username is required");
	const u = await v1("/user/" + encodeURIComponent(q), 3600);
	if (!u || !u.user_id) throw new Error('Sleeper user "' + q + '" not found');
	return u;
}
const avatarUrls = (a) => (a ? { avatar_url: `${CDN}/avatars/${a}`, avatar_thumb_url: `${CDN}/avatars/thumbs/${a}` } : { avatar_url: null, avatar_thumb_url: null });
function publicUser(u) { return { user_id: u.user_id, username: u.username || null, display_name: u.display_name || null, avatar: u.avatar || null, ...avatarUrls(u.avatar), is_bot: !!u.is_bot }; }
const mine = (rosters, id) => rosters.find((r) => r.owner_id === id || (r.co_owners || []).includes(id));
const benchOf = (r) => (r.players || []).filter((x) => !(r.starters || []).includes(x) && !(r.reserve || []).includes(x) && !(r.taxi || []).includes(x));
function formatLabel(ss, sport) {
	ss = ss || {};
	if (sport !== "nfl") return "Custom points (" + Object.keys(ss).length + " scored stats)";
	const rec = ss.rec || 0; const f = rec >= 1 ? "PPR" : rec >= 0.5 ? "Half PPR" : rec > 0 ? rec + " PPR" : "Standard";
	const extra = [];
	if (ss.bonus_rec_te) extra.push("TE premium +" + ss.bonus_rec_te);
	if ((ss.pass_td ?? 4) !== 4) extra.push(ss.pass_td + "-pt pass TD");
	if (Object.keys(ss).some((k) => k.startsWith("idp_"))) extra.push("IDP");
	return extra.length ? f + " (" + extra.join(", ") + ")" : f;
}
function leagueSummary(L, full = true) {
	const s = L.settings || {};
	const pick = (pre) => Object.fromEntries(Object.entries(s).filter(([k]) => k.startsWith(pre)));
	const out = {
		league_id: L.league_id, name: L.name, sport: L.sport, season: L.season, season_type: L.season_type, status: L.status, total_rosters: L.total_rosters,
		avatar: L.avatar || null, ...avatarUrls(L.avatar),
		scoring_format: formatLabel(L.scoring_settings, L.sport), roster_positions: L.roster_positions || [],
		starting_slots: (L.roster_positions || []).filter((x) => !NON_SLOTS.includes(x)),
		slot_eligibility: slotTable(L.sport, L.roster_positions),
		type: { 0: "redraft", 1: "keeper", 2: "dynasty" }[s.type] ?? (s.type ?? null), best_ball: !!s.best_ball,
		waivers: { type: { 0: "rolling", 1: "reverse standings", 2: "FAAB" }[s.waiver_type] ?? (s.waiver_type ?? null), waiver_day_of_week: s.waiver_day_of_week ?? null, waiver_clear_days: s.waiver_clear_days ?? null, waiver_budget: s.waiver_budget ?? null, waiver_bid_min: s.waiver_bid_min ?? null, daily_waivers: s.daily_waivers ?? null },
		playoffs: { start_week: s.playoff_week_start ?? null, teams: s.playoff_teams ?? null, round_type: s.playoff_round_type ?? null, seed_type: s.playoff_seed_type ?? null },
		trade_deadline: s.trade_deadline ?? null, current_leg: s.leg ?? null, last_scored_leg: s.last_scored_leg ?? null,
		draft_id: L.draft_id || null, previous_league_id: L.previous_league_id || null,
	};
	if (full) Object.assign(out, { scoring_settings: L.scoring_settings || {}, position_limits: pick("position_limit_"), reserve: { slots: s.reserve_slots ?? null, ...pick("reserve_allow_") }, taxi: { slots: s.taxi_slots ?? null, years: s.taxi_years ?? null }, settings: s, metadata: L.metadata || {} });
	return out;
}
async function scoredWeek(L, week, kind = "proj", positions) {
	const { season, week: w } = await seasonWeek(L.sport, L.season, week);
	const wd = await weekData(kind, L.sport, season, w, L.scoring_settings || {}, null, positions || (L.sport === "nfl" ? leaguePositions(L) : null));
	return { w, season, wd, data: wkProxy(wd) };
}
const userNames = (users) => Object.fromEntries((users || []).map((u) => [u.user_id, { display_name: u.display_name, team_name: (u.metadata || {}).team_name || null }]));
function rosterRow(r, un, m) {
	const st = r.settings || {};
	return {
		roster_id: r.roster_id, owner_id: r.owner_id || null, owner: (un[r.owner_id] || {}).display_name || null, team_name: (un[r.owner_id] || {}).team_name || null, co_owners: r.co_owners || [],
		record: `${st.wins || 0}-${st.losses || 0}${st.ties ? "-" + st.ties : ""}`, wins: st.wins || 0, losses: st.losses || 0, ties: st.ties || 0,
		points_for: Math.round(((st.fpts || 0) + (st.fpts_decimal || 0) / 100) * 100) / 100, points_against: Math.round(((st.fpts_against || 0) + (st.fpts_against_decimal || 0) / 100) * 100) / 100,
		waiver_position: st.waiver_position ?? null, waiver_budget_used: st.waiver_budget_used || 0,
		streak: (r.metadata || {}).streak || null, record_string: (r.metadata || {}).record || null,
		starters: m(r.starters), bench: m(benchOf(r)), reserve: m(r.reserve), taxi: m(r.taxi), keepers: r.keepers || [],
	};
}

// injury designation from this week's projection rows (the game-day report; fresher than the daily player file)
async function weekInjury(sport) {
	if (!["nfl", "nba"].includes(sport)) return null;
	try { const { season, week } = await seasonWeek(sport); return await weekData("proj", sport, season, week, null, null, null, "regular"); } catch { return null; }
}
// ---------- schema helpers ----------
const S = (type, extra = {}) => ({ type, ...extra });
const SPORT = S("string", { enum: SPORTS, default: "nfl", description: "Sport (default nfl). Season-long leagues exist for nfl and nba." });
const SCORE_SPORT = S("string", { enum: SCORE_SPORTS, default: "nfl", description: "Sport (default nfl)." });
const WEEK = S("integer", { minimum: 1, maximum: 30, description: "Week / scoring period (default: the sport's current week). NFL weeks are 1-18." });
const SEASON = S("string", { pattern: "^\\d{4}$", description: "Season year, e.g. \"2026\" (default: current)." });
const SEASON_TYPE = S("string", { enum: ["regular", "post", "pre"], default: "regular" });
const LID = S("string", { pattern: "^\\d{6,25}$", description: "Sleeper league id (from get_user_leagues)." });
const DID = S("string", { pattern: "^\\d{6,25}$", description: "Sleeper draft id (from get_drafts or get_user_drafts)." });
const PID = S("string", { minLength: 1, maxLength: 20, description: "Sleeper player id (from search_players). NFL team defenses use the team abbreviation, e.g. \"KC\"." });
const USER = S("string", { minLength: 1, maxLength: 64, description: "Sleeper username or user id." });
const POS = S("string", { minLength: 1, maxLength: 8, description: "Position, e.g. QB/RB/WR/TE/K/DEF (NFL), DL/LB/DB (NFL IDP), PG/SG/SF/PF/C (NBA)." });
const LIMIT = (max, def) => S("integer", { minimum: 1, maximum: max, default: def });
const DATE = S("string", { pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: "Date YYYY-MM-DD (US Eastern game date)." });
const RO = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true };
const O = (props, required = Object.keys(props)) => ({ type: "object", properties: props, required, additionalProperties: true });
const A = (items = { type: "object" }) => ({ type: "array", items });
const OBJ = { type: "object" };
const NUL = (t) => ({ type: [t, "null"] });
// Why a roster has no matchup in a week: Sleeper gives every unpaired roster a null matchup_id
// and says nothing about the cause, so it is worked out from the league, the week and the brackets.
export const NO_MATCHUP_NOTES = {
	not_started: "The league's season has not started yet.",
	season_over: "The league's season is over.",
	not_set: "Sleeper has not set this week's matchups yet. In the playoffs it pairs the next round once the current round is final.",
	eliminated: "This team was knocked out of the playoffs.",
	missed_playoffs: "This team did not make the playoffs.",
	playoff_bye: "This team has a playoff bye this round.",
	bye: "This team has no opponent this week.",
};

export function playoffRound(week, playoffStart, roundType, rounds) {
	const d = week - playoffStart;
	if (roundType === 2) return Math.floor(d / 2) + 1;
	if (roundType === 1) return Math.min(d + 1, rounds);
	return d + 1;
}

export function noMatchupReason({ status, week, startWeek, playoffStart, lastWeek, roundType, rosterId, anyMatchup, winners }) {
	if (status === "pre_draft" || status === "drafting" || week < startWeek) return "not_started";
	if (status === "complete" || week > lastWeek) return "season_over";
	if (!anyMatchup) return "not_set";
	if (week < playoffStart) return "bye";
	const games = winners || [];
	if (games.some((g) => g.l === rosterId)) return "eliminated";
	const playsIn = games.filter((g) => g.t1 === rosterId || g.t2 === rosterId).map((g) => g.r);
	if (playsIn.length === 0) return "missed_playoffs";
	const round = playoffRound(week, playoffStart, roundType, Math.max(...games.map((g) => g.r)));
	if (Math.min(...playsIn) > round) return "playoff_bye";
	return "not_set";
}
const PLAYER_OUT = O({ id: { type: "string" }, name: NUL("string"), pos: NUL("string"), positions: A({ type: "string" }), team: NUL("string") }, ["id"]);

// ---------- tools ----------
const tools = {
	get_sport_state: {
		title: "Sport state", description: "Current season, week (leg), season type and key dates for a sport. Use it to learn 'this week' before other calls.",
		props: { sport: SPORT }, required: [], out: O({ sport: { type: "string" }, available: { type: "boolean" }, state: NUL("object") }), ttl: 300,
		run: async ({ sport = "nfl" }) => { const st = await sportState(sport); return { sport, available: !!st, state: st }; },
	},
	get_user: {
		title: "User", description: "Look up a Sleeper user by username or user id: user_id, username, display_name, avatar URLs.",
		props: { username: USER }, required: ["username"], out: O({ user_id: { type: "string" }, username: NUL("string"), display_name: NUL("string") }), ttl: 3600,
		run: async ({ username }) => publicUser(await user(username)),
	},
	get_user_leagues: {
		title: "User's leagues", description: "All of a user's leagues for a sport and season (default: nfl, current season) with slots, scoring format, waivers and playoff settings. Start here to find a league_id.",
		props: { username: USER, sport: SPORT, season: SEASON }, required: ["username"], out: O({ user: OBJ, sport: { type: "string" }, season: { type: "string" }, leagues: A() }), ttl: 300,
		run: async ({ username, sport = "nfl", season }) => {
			const u = await user(username); const { season: s } = await seasonWeek(sport, season);
			const ls = (await v1(`/user/${u.user_id}/leagues/${sport}/${s}`, 300)) || [];
			return { user: publicUser(u), sport, season: s, leagues: ls.map((L) => leagueSummary(L, false)), note: LEAGUE_SPORTS.includes(sport) ? undefined : "Sleeper runs season-long leagues only for nfl and nba; other sports usually return none." };
		},
	},
	get_user_drafts: {
		title: "User's drafts", description: "All drafts a user is in for a sport and season (league drafts and mock drafts): draft_id, type, status, start time, settings.",
		props: { username: USER, sport: SPORT, season: SEASON }, required: ["username"], out: O({ user: OBJ, sport: { type: "string" }, season: { type: "string" }, drafts: A() }), ttl: 300,
		run: async ({ username, sport = "nfl", season }) => {
			const u = await user(username); const { season: s } = await seasonWeek(sport, season);
			const ds = (await v1(`/user/${u.user_id}/drafts/${sport}/${s}`, 300)) || [];
			return { user: publicUser(u), sport, season: s, drafts: ds.map(draftSummary) };
		},
	},
	get_league: {
		title: "League", description: "Everything about one league: sport, slots and which positions each slot accepts, full scoring_settings and format, waivers/FAAB, position limits, IR and taxi rules, playoff format, trade deadline, raw settings.",
		props: { league_id: LID }, required: ["league_id"], out: O({ league_id: { type: "string" }, name: NUL("string"), sport: NUL("string"), scoring_settings: OBJ, roster_positions: A({ type: "string" }), slot_eligibility: OBJ }), ttl: 60,
		run: async ({ league_id }) => leagueSummary(await league(league_id)),
	},
	get_league_users: {
		title: "League members", description: "Every member of a league: user_id, display name, team name, which roster they own or co-own (roster_id, role), commissioner flag, avatar URLs.",
		props: { league_id: LID }, required: ["league_id"], out: O({ league_id: { type: "string" }, users: A() }), ttl: 300,
		run: async ({ league_id }) => {
			needId(league_id, "league_id");
			const [us0, rosters] = await Promise.all([v1("/league/" + league_id + "/users", 300), v1("/league/" + league_id + "/rosters")]); const us = us0 || [];
			const rid = (id) => { const r = (rosters || []).find((x) => x.owner_id === id); if (r) return { roster_id: r.roster_id, role: "owner" }; const c = (rosters || []).find((x) => (x.co_owners || []).includes(id)); return c ? { roster_id: c.roster_id, role: "co_owner" } : { roster_id: null, role: "no team" }; };
			return { league_id, users: us.map((u) => ({ user_id: u.user_id, ...rid(u.user_id), display_name: u.display_name, team_name: (u.metadata || {}).team_name || null, is_commissioner: !!u.is_owner, is_bot: !!u.is_bot, avatar: u.avatar || null, ...avatarUrls(u.avatar) })) };
		},
	},
	get_rosters: {
		title: "All rosters", description: "Every team in a league: owner, record, points for/against, waiver position and FAAB used, starters/bench/IR/taxi with injury status and the league-scored projection for the week. Standings = sort by wins then points_for.",
		props: { league_id: LID, week: WEEK }, required: ["league_id"], out: O({ league_id: { type: "string" }, week: { type: "integer" }, scoring_format: { type: "string" }, rosters: A() }), ttl: 30,
		run: async ({ league_id, week }) => {
			const L = await league(league_id);
			const [rosters, users, P, wk] = await Promise.all([v1("/league/" + league_id + "/rosters"), v1("/league/" + league_id + "/users", 300), players(L.sport), scoredWeek(L, week)]);
			const un = userNames(users); const m = (ids) => (ids || []).map((x) => label(P, x, wk.data, L.sport));
			const rows = (rosters || []).map((r) => rosterRow(r, un, m));
			rows.sort((a, b) => b.wins - a.wins || b.points_for - a.points_for || a.roster_id - b.roster_id);
			rows.forEach((r, i) => (r.standing = i + 1));
			return { league_id, sport: L.sport, week: wk.w, scoring_format: formatLabel(L.scoring_settings, L.sport), rosters: rows };
		},
	},
	get_my_roster: {
		title: "My roster", description: "One user's roster in a league: starters (an empty slot shows as id \"0\"), bench, IR, taxi, record, FAAB used, with injury status, league-scored projection (proj) and opponent for the week, and each starting slot's name.",
		props: { username: USER, league_id: LID, week: WEEK }, required: ["username", "league_id"], out: O({ roster_id: { type: "integer" }, week: { type: "integer" }, starters: A(), bench: A() }), ttl: 30,
		run: async ({ username, league_id, week }) => {
			const L = await league(league_id); const u = await user(username);
			const [rosters, users, P, wk] = await Promise.all([v1("/league/" + league_id + "/rosters"), v1("/league/" + league_id + "/users", 300), players(L.sport), scoredWeek(L, week)]);
			const r = mine(rosters || [], u.user_id);
			if (!r) throw new Error(`${u.display_name || username} has no roster in league ${league_id}`);
			const m = (ids) => (ids || []).map((x) => label(P, x, wk.data, L.sport));
			const row = rosterRow(r, userNames(users), m);
			const slots = (L.roster_positions || []).filter((x) => !NON_SLOTS.includes(x));
			row.starters = row.starters.map((p, i) => ({ slot: slots[i] || null, ...p }));
			return { league_id, sport: L.sport, week: wk.w, scoring_format: formatLabel(L.scoring_settings, L.sport), ...row };
		},
	},
	get_matchups: {
		title: "Matchups", description: "Every head-to-head matchup in a league for a week: both lineups with league-scored projections, projected totals and actual points so far.",
		props: { league_id: LID, week: WEEK }, required: ["league_id"], out: O({ league_id: { type: "string" }, week: { type: "integer" }, matchups: A() }), ttl: 30,
		run: async ({ league_id, week }) => matchupsFor(await league(league_id), week),
	},
	get_matchup: {
		title: "My matchup", description: "One user's matchup for a week: their lineup and their opponent's, with league-scored projections, projected totals and actual points. With no matchup, you and opponent are null and reason says why: not_started, season_over, not_set (Sleeper has not paired the week yet), eliminated, missed_playoffs, playoff_bye or bye.",
		props: { username: USER, league_id: LID, week: WEEK }, required: ["username", "league_id"], out: O({ week: { type: "integer" }, you: NUL("object"), opponent: NUL("object"), reason: { type: "string", enum: Object.keys(NO_MATCHUP_NOTES) }, note: { type: "string" } }, ["week", "you", "opponent"]), ttl: 30,
		run: async ({ username, league_id, week }) => {
			const L = await league(league_id); const u = await user(username);
			const [all, rosters] = await Promise.all([matchupsFor(L, week), v1("/league/" + league_id + "/rosters")]);
			const r = mine(rosters || [], u.user_id); if (!r) throw new Error(`${u.display_name || username} has no roster in league ${league_id}`);
			const mm = all.matchups.find((x) => x.sides.some((s) => s.roster_id === r.roster_id));
			if (!mm) {
				const s = L.settings || {}; const playoffStart = s.playoff_week_start || (L.sport === "nfl" ? 15 : 20);
				const anyMatchup = all.matchups.length > 0;
				const winners = anyMatchup && all.week >= playoffStart ? await v1("/league/" + league_id + "/winners_bracket", 300) : null;
				const reason = noMatchupReason({ status: L.status, week: all.week, startWeek: s.start_week || 1, playoffStart, lastWeek: lastWeekOf(L), roundType: s.playoff_round_type || 0, rosterId: r.roster_id, anyMatchup, winners });
				return { league_id, week: all.week, you: null, opponent: null, reason, note: NO_MATCHUP_NOTES[reason] };
			}
			return { league_id, week: all.week, matchup_id: mm.matchup_id, you: mm.sides.find((s) => s.roster_id === r.roster_id), opponent: mm.sides.find((s) => s.roster_id !== r.roster_id) || null };
		},
	},
	get_playoff_bracket: {
		title: "Playoff bracket", description: "A league's playoff bracket(s): winners, losers or both. Each match: round r, match m, roster ids t1/t2, winner w, loser l, placement p, and where teams came from.",
		props: { league_id: LID, bracket: S("string", { enum: ["winners", "losers", "both"], default: "both" }) }, required: ["league_id"], out: O({ league_id: { type: "string" }, winners: NUL("array"), losers: NUL("array") }), ttl: 300,
		run: async ({ league_id, bracket = "both" }) => {
			needId(league_id, "league_id");
			const [w, l] = await Promise.all([bracket !== "losers" ? v1("/league/" + league_id + "/winners_bracket", 300) : null, bracket !== "winners" ? v1("/league/" + league_id + "/losers_bracket", 300) : null]);
			return { league_id, winners: bracket !== "losers" ? w || [] : null, losers: bracket !== "winners" ? l || [] : null };
		},
	},
	get_transactions: {
		title: "Transactions", description: "A league's transactions for a week/round: waiver claims (with FAAB bids), free-agent adds, drops, trades (incl. traded picks and FAAB) and commissioner moves, with player names and status. Optional type filter.",
		props: { league_id: LID, week: WEEK, type: S("string", { enum: ["waiver", "free_agent", "trade", "commissioner"] }), status: S("string", { enum: ["complete", "failed", "pending"] }) }, required: ["league_id"], out: O({ league_id: { type: "string" }, week: { type: "integer" }, transactions: A() }), ttl: 30,
		run: async ({ league_id, week, type, status }) => {
			const L = await league(league_id); const { week: w } = await seasonWeek(L.sport, L.season, week);
			const [tx, P] = await Promise.all([v1("/league/" + league_id + "/transactions/" + w, 30), players(L.sport)]);
			const nm = (id) => label(P, id, null, L.sport).name;
			const map = (o) => o && Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { name: nm(k), roster_id: v }]));
			const out = (tx || []).filter((t) => (!type || t.type === type) && (!status || t.status === status)).map((t) => ({ transaction_id: t.transaction_id, type: t.type, status: t.status, week: t.leg, created: t.created, status_updated: t.status_updated, roster_ids: t.roster_ids, creator: t.creator, adds: map(t.adds), drops: map(t.drops), waiver_bid: (t.settings || {}).waiver_bid ?? null, draft_picks: t.draft_picks || [], waiver_budget: t.waiver_budget || [], notes: (t.metadata || {}).notes || null }));
			out.sort((a, b) => (b.created || 0) - (a.created || 0));
			return { league_id, week: w, transactions: out };
		},
	},
	get_traded_picks: {
		title: "Traded picks", description: "Every future draft pick in a league that has changed hands: season, round, original roster (roster_id), current owner (owner_id) and previous owner.",
		props: { league_id: LID }, required: ["league_id"], out: O({ league_id: { type: "string" }, traded_picks: A() }), ttl: 300,
		run: async ({ league_id }) => { needId(league_id, "league_id"); return { league_id, traded_picks: (await v1("/league/" + league_id + "/traded_picks", 300)) || [] }; },
	},
	get_drafts: {
		title: "League drafts", description: "All drafts for a league (type, status, start time, order, settings). Use get_draft or get_draft_picks for one draft.",
		props: { league_id: LID }, required: ["league_id"], out: O({ league_id: { type: "string" }, drafts: A() }), ttl: 300,
		run: async ({ league_id }) => { needId(league_id, "league_id"); return { league_id, drafts: ((await v1("/league/" + league_id + "/drafts", 300)) || []).map(draftSummary) }; },
	},
	get_draft: {
		title: "Draft", description: "One draft in full: type (snake/auction/linear), status, settings (rounds, timer, budget), draft order by user and slot→roster mapping, plus every traded pick in that draft.",
		props: { draft_id: DID }, required: ["draft_id"], out: O({ draft: OBJ, traded_picks: A() }), ttl: 60,
		run: async ({ draft_id }) => {
			needId(draft_id, "draft_id");
			const [d, tp] = await Promise.all([v1("/draft/" + draft_id, 60), v1("/draft/" + draft_id + "/traded_picks", 300)]);
			if (!d) throw new Error("Draft " + draft_id + " not found");
			return { draft: { ...draftSummary(d), draft_order: d.draft_order || null, slot_to_roster_id: d.slot_to_roster_id || null, settings: d.settings || {}, metadata: d.metadata || {} }, traded_picks: tp || [] };
		},
	},
	get_draft_picks: {
		title: "Draft picks", description: "Every pick made in a draft, in order: round, pick number, slot, roster, who picked, the player (name, position, team), keeper flag and auction amount.",
		props: { draft_id: DID, limit: LIMIT(1000, 1000) }, required: ["draft_id"], out: O({ draft_id: { type: "string" }, picks: A() }), ttl: 30,
		run: async ({ draft_id, limit = 1000 }) => {
			needId(draft_id, "draft_id");
			const d = await v1("/draft/" + draft_id, 60); if (!d) throw new Error("Draft " + draft_id + " not found");
			const [picks, P] = await Promise.all([v1("/draft/" + draft_id + "/picks", 30), players(d.sport || "nfl")]);
			return { draft_id, sport: d.sport || "nfl", status: d.status, picks: (picks || []).slice(0, limit).map((p) => ({ round: p.round, pick_no: p.pick_no, draft_slot: p.draft_slot, roster_id: p.roster_id, picked_by: p.picked_by || null, player: P[p.player_id] ? label(P, p.player_id, null, d.sport) : { id: p.player_id, name: [p.metadata?.first_name, p.metadata?.last_name].filter(Boolean).join(" ") || null, pos: p.metadata?.position || null, positions: [], team: p.metadata?.team || null }, is_keeper: !!p.is_keeper, amount: p.metadata?.amount ? Number(p.metadata.amount) : null })) };
		},
	},
	search_players: {
		title: "Search players", description: "Find players by name (and/or position, team) in any sport: player_id, positions, team, status, injury, depth chart, age, experience. Leave query empty to list by position/team.",
		props: { query: S("string", { maxLength: 60, description: "Name or part of a name (case and punctuation ignored)." }), sport: SPORT, position: POS, team: S("string", { maxLength: 6, description: "Team abbreviation, e.g. KC" }), active_only: S("boolean", { default: true }), limit: LIMIT(100, 10) }, required: [], out: O({ sport: { type: "string" }, players: A(PLAYER_OUT) }), ttl: 3600,
		run: async ({ query = "", sport = "nfl", position, team, active_only = true, limit = 10 }) => {
			if (!query && !position && !team) throw new Error("Give a query, a position or a team");
			const P = await players(sport); const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();
			const q = norm(query); const T = team ? team.toUpperCase() : null; const POSU = position ? position.toUpperCase() : null;
			const hits = [];
			for (const p of Object.values(P)) {
				if (active_only && p.active === false) continue;
				if (T && String(p.team || "").toUpperCase() !== T) continue;
				if (POSU && !positionsOf(p, sport).includes(POSU) && p.position !== POSU) continue;
				if (q) { const n = norm(nameOf(p)); if (!n.includes(q) && !q.split(" ").every((w) => n.includes(w))) continue; }
				hits.push(p);
			}
			const exact = (p) => (q && norm(nameOf(p)) === q ? 0 : 1);
			hits.sort((a, b) => exact(a) - exact(b) || (a.search_rank || 9e6) - (b.search_rank || 9e6) || String(a.player_id).localeCompare(String(b.player_id)));
			const wi = await weekInjury(sport); const wkI = wi ? new Proxy({}, { get: (_, id) => { const d = wi.get(id); return d ? { injury: d.injury } : undefined; } }) : null;
			return { sport, total_matches: hits.length, players: hits.slice(0, limit).map((p) => ({ ...label(P, p.player_id, wkI, sport), active: p.active ?? null, age: p.age ?? null, years_exp: p.years_exp ?? null, number: p.number ?? null, depth_chart_position: p.depth_chart_position ?? null, depth_chart_order: p.depth_chart_order ?? null, injury_body_part: p.injury_body_part ?? null, injury_notes: p.injury_notes ?? null, college: p.college ?? null, ...headshots(sport, p) })) };
		},
	},
	get_player: {
		title: "Player", description: "One player's full profile by player_id (any sport): team, positions, status, depth chart, bio, external ids, headshot URL, plus injury_this_week (the game-day designation such as Questionable, from this week's report) and this week's opponent.",
		props: { player_id: PID, sport: SCORE_SPORT }, required: ["player_id"], out: O({ sport: { type: "string" }, player: NUL("object") }), ttl: 300,
		run: async ({ player_id, sport = "nfl" }) => {
			if (!/^[A-Za-z0-9_-]{1,20}$/.test(player_id)) throw new Error("player_id must be a Sleeper player id");
			const p = await get(`${COM}/players/${sport}/${encodeURIComponent(player_id)}`, 300);
			if (!p || !p.player_id) throw new Error(`No ${sport} player with id ${player_id}`);
			const out = {}; for (const [k, v] of Object.entries(p)) if (v != null && !k.startsWith("search_")) out[k] = v;
			const wi = await weekInjury(sport); const d = wi && wi.get(String(p.player_id));
			return { sport, player: { ...out, name: nameOf(p), positions: positionsOf(p, sport), injury_this_week: d ? d.injury || null : null, injury_status: out.injury_status ?? (d ? d.injury || null : null), opponent_this_week: d ? d.opp : null, ...headshots(sport, p) } };
		},
	},
	get_player_news: {
		title: "Player news", description: "Latest news blurbs for one player (headline, analysis, source, published time). Available mainly for NFL (and some college football).",
		props: { player_id: PID, sport: SPORT, limit: LIMIT(50, 10) }, required: ["player_id"], out: O({ player_id: { type: "string" }, news: A() }), ttl: 300,
		run: async ({ player_id, sport = "nfl", limit = 10 }) => {
			if (!/^[A-Za-z0-9_-]{1,20}$/.test(player_id)) throw new Error("player_id must be a Sleeper player id");
			const n = (await get(`${COM}/players/${sport}/${encodeURIComponent(player_id)}/news`, 300)) || [];
			return { sport, player_id, news: (Array.isArray(n) ? n : []).sort((a, b) => (b.published || 0) - (a.published || 0)).slice(0, limit).map((x) => ({ published: x.published, source: x.source, title: x.metadata?.title || null, description: x.metadata?.description || null, analysis: x.metadata?.analysis || null, url: x.metadata?.url || null })) };
		},
	},
	get_trending_players: {
		title: "Trending players", description: "Most added or dropped players across all Sleeper leagues over the last N hours (default 24). Data from Sleeper; credit Sleeper when shown. Trends exist for nfl and nba.",
		props: { sport: SPORT, type: S("string", { enum: ["add", "drop"], default: "add" }), lookback_hours: S("integer", { minimum: 1, maximum: 168, default: 24 }), limit: LIMIT(200, 25), league_id: S("string", { pattern: "^\\d{6,25}$", description: "Optional: mark which trending players are free agents in this league; its sport is used." }) }, required: [], out: O({ sport: { type: "string" }, type: { type: "string" }, players: A(), attribution: { type: "string" } }), ttl: 300,
		run: async ({ sport = "nfl", type = "add", lookback_hours = 24, limit = 25, league_id }) => {
			if (league_id) ({ sport } = await league(league_id));
			const [t, P, rosters] = await Promise.all([v1(`/players/${sport}/trending/${type}?lookback_hours=${lookback_hours}&limit=${limit}`, 300), players(sport), league_id ? v1("/league/" + league_id + "/rosters") : null]);
			const own = new Map(); for (const r of rosters || []) for (const x of [...(r.players || []), ...(r.reserve || []), ...(r.taxi || [])]) own.set(x, r.roster_id);
			return { sport, type, lookback_hours, attribution: "Trending data from Sleeper (sleeper.com)", players: (t || []).map((x) => ({ ...label(P, x.player_id, null, sport), count: x.count, ...(league_id ? { rostered_by: own.get(x.player_id) ?? null, free_agent: !own.has(x.player_id) } : {}) })) };
		},
	},
	get_projections: {
		title: "Projections", description: "Projected stat lines and fantasy points for a week (or the whole season), any sport with projections (nfl, nba). Scored with a league's scoring_settings when league_id is given, else a preset. NFL first downs are re-estimated from yards at measured per-position rates, since Sleeper projects them as yards/10. Filter by position or player ids.",
		props: { sport: SPORT, league_id: LID, preset: S("string", { enum: ["half_ppr", "ppr", "std"], description: "NFL preset when no league_id (default half_ppr)." }), season: SEASON, week: WEEK, whole_season: S("boolean", { default: false }), season_type: SEASON_TYPE, position: POS,  player_ids: S("array", { items: { type: "string" }, maxItems: 100 }), limit: LIMIT(500, 50), offset: S("integer", { minimum: 0, maximum: 20000, default: 0, description: "Skip this many rows (paging; see next_offset)." }), include_stats: S("boolean", { default: false }) }, required: [], out: O({ sport: { type: "string" }, season: { type: "string" }, week: NUL("integer"), scoring_format: { type: "string" }, players: A(PLAYER_OUT) }), ttl: 300,
		run: (a) => statTable("proj", a),
	},
	get_player_stats: {
		title: "Player stats", description: "Actual stat lines and fantasy points for a week, a whole season or one calendar date, any sport. Scored with a league's scoring_settings when league_id is given, else a preset. Filter by position or player ids.",
		props: { sport: SCORE_SPORT, league_id: LID, preset: S("string", { enum: ["half_ppr", "ppr", "std"] }), season: SEASON, week: WEEK, whole_season: S("boolean", { default: false }), date: DATE, season_type: SEASON_TYPE, position: POS,  player_ids: S("array", { items: { type: "string" }, maxItems: 100 }), limit: LIMIT(500, 50), offset: S("integer", { minimum: 0, maximum: 20000, default: 0, description: "Skip this many rows (paging; see next_offset)." }), include_stats: S("boolean", { default: false }) }, required: [], out: O({ sport: { type: "string" }, season: NUL("string"), week: NUL("integer"), scoring_format: { type: "string" }, players: A(PLAYER_OUT) }), ttl: 120,
		run: (a) => statTable("stats", a),
	},
	get_player_history: {
		title: "Player game log", description: "One player's stats or projections for every week of a season (game log), with fantasy points per week (league-scored if league_id given) and the season total.",
		props: { player_id: PID, sport: SPORT, kind: S("string", { enum: ["stats", "projections"], default: "stats" }), season: SEASON, season_type: SEASON_TYPE, league_id: LID, preset: S("string", { enum: ["half_ppr", "ppr", "std"] }) }, required: ["player_id"], out: O({ player_id: { type: "string" }, season: { type: "string" }, weeks: A(), total: NUL("number") }), ttl: 600,
		run: async ({ player_id, sport = "nfl", kind = "stats", season, season_type = "regular", league_id, preset }) => {
			if (!/^[A-Za-z0-9_-]{1,20}$/.test(player_id)) throw new Error("player_id must be a Sleeper player id");
			let ss = null, fmt = sport === "nfl" ? { half_ppr: "Half PPR", ppr: "PPR", std: "Standard" }[preset || "half_ppr"] : "Sleeper standard";
			if (league_id) { const L = await league(league_id); ss = L.scoring_settings; fmt = formatLabel(ss, L.sport); sport = L.sport; season = season || L.season; }
			const { season: s } = await seasonWeek(sport, season);
			const base = kind === "projections" ? "projections" : "stats";
			const m = (await get(`${COM}/${base}/${sport}/player/${encodeURIComponent(player_id)}?season_type=${season_type}&season=${s}&grouping=week`, 600)) || {};
			const obj = m && typeof m === "object" && !Array.isArray(m) ? m : {};
			const fdPos = kind === "projections" && sport === "nfl" ? ((await players(sport).catch(() => ({})))[player_id] || {}).position : null;
			const nums = Object.keys(obj).map(Number).filter((n) => n > 0); const maxW = nums.length ? Math.max(...nums) : 0;
			const weeks = [];
			for (let w = 1; w <= maxW; w++) {
				const r = obj[String(w)];
				if (r && fdPos !== null) r.stats = fixFirstDowns(r.stats, fdPos);
				if (!r || !r.stats) { weeks.push({ week: w, played: false, points: null, note: "no game this week (bye) or no data" }); continue; }
				const played = kind === "projections" ? true : !!(r.stats.gp || r.stats.gms_active && Object.keys(r.stats).some((k) => !/^(gms_active|pos_rank_|gp)/.test(k)));
				const pts = ss ? scoreStats(r.stats, ss) : presetPts(r.stats, preset, sport);
				weeks.push({ week: w, played, opponent: r.opponent || null, team: r.team || null, points: played ? pts ?? 0 : 0, note: played ? undefined : "on roster but did not play (inactive, injured or rested)", stats: r.stats });
			}
			const total = weeks.length ? Math.round(weeks.reduce((x, w) => x + (w.points || 0), 0) * 100) / 100 : null;
			return { sport, player_id, kind, season: s, season_type, scoring_format: fmt, weeks, total };
		},
	},
	get_free_agents: {
		title: "Free agents", description: "Best players not on any roster in a league (any sport with projections), sorted by league-scored projection for the week. Healthy players only unless include_injured. Use for waiver pickups and streaming (K, DEF, IDP).",
		props: { league_id: LID, position: POS, week: WEEK, limit: LIMIT(200, 15), include_injured: S("boolean", { default: false }) }, required: ["league_id"], out: O({ league_id: { type: "string" }, week: { type: "integer" }, players: A(PLAYER_OUT) }), ttl: 60,
		run: async ({ league_id, position, week, limit = 15, include_injured = false }) => {
			const L = await league(league_id); const sport = L.sport;
			const POSU = position ? position.toUpperCase() : null;
			const [rosters, P, wk] = await Promise.all([v1("/league/" + league_id + "/rosters"), players(sport), scoredWeek(L, week, "proj", POSU && sport === "nfl" ? [POSU] : null)]);
			const taken = new Set(); for (const r of rosters || []) for (const x of [...(r.players || []), ...(r.reserve || []), ...(r.taxi || [])]) taken.add(x);
			const canStart = new Set(leaguePositions(L));
			const out = [];
			for (const p of Object.values(P)) {
				if (taken.has(p.player_id)) continue;
				const pos = positionsOf(p, sport); if (!pos.length) continue;
				if (POSU ? !pos.includes(POSU) : canStart.size && !pos.some((x) => canStart.has(x))) continue;
				const isDef = p.position === "DEF";
				if (!isDef && !p.team) continue;
				if (!isDef && p.active === false) continue;
				const d = wk.wd.get(p.player_id); const inj = d && d.injury !== undefined ? d.injury : p.injury_status;
				if (!include_injured && (BAD_STATUS.includes(inj) || (sport === "nfl" && !isDef && p.status && p.status !== "Active"))) continue;
				out.push(p);
			}
			const pj = (p) => { const d = wk.wd.get(p.player_id); return d && d.pts != null ? d.pts : -1; };
			out.sort((a, b) => pj(b) - pj(a) || (a.search_rank || 9e6) - (b.search_rank || 9e6) || String(a.player_id).localeCompare(String(b.player_id)));
			return { league_id, sport, week: wk.w, scoring_format: formatLabel(L.scoring_settings, sport), note: sport === "nfl" ? undefined : "proj is the projected total for all of the player's games this week (see games and opp)", waiver_budget: (L.settings || {}).waiver_budget ?? null, players: out.slice(0, limit).map((p) => label(P, p.player_id, wk.data, sport)) };
		},
	},
	get_schedule: {
		title: "Schedule", description: "A sport's game schedule for a season (regular or post): week, date, home, away, status. Filter by week or team. Use it to find byes (NFL teams missing from a week).",
		props: { sport: SPORT, season: SEASON, season_type: S("string", { enum: ["regular", "post"], default: "regular" }), week: WEEK, team: S("string", { maxLength: 6 }) }, required: [], out: O({ sport: { type: "string" }, season: { type: "string" }, games: A() }), ttl: 3600,
		run: async ({ sport = "nfl", season, season_type = "regular", week, team }) => {
			const { season: s } = await seasonWeek(sport, season);
			const g = (await get(`${COM}/schedule/${sport}/${season_type}/${s}`, 3600)) || [];
			const T = team ? team.toUpperCase() : null;
			const games = (Array.isArray(g) ? g : []).filter((x) => (!week || x.week === week) && (!T || x.home === T || x.away === T)).map((x) => ({ game_id: x.game_id, week: x.week, date: x.date, home: x.home, away: x.away, status: x.status }));
			let bye = undefined;
			if (sport === "nfl" && week && !T && games.length) { const playing = new Set(games.flatMap((x) => [x.home, x.away])); const allTeams = new Set((Array.isArray(g) ? g : []).flatMap((x) => [x.home, x.away])); bye = [...allTeams].filter((t) => !playing.has(t)).sort(); }
			return { sport, season: s, season_type, week: week || null, games, teams_on_bye: bye };
		},
	},
	get_scores: {
		title: "Scores", description: "Live and final game scores for a sport, by calendar date (any sport incl. golf, tennis, soccer) or by season + week (nfl, nba, cfb, cbb): teams, score, status, period, clock.",
		props: { sport: SCORE_SPORT, date: DATE, season: SEASON, week: WEEK, season_type: SEASON_TYPE }, required: [], out: O({ sport: { type: "string" }, games: A() }), ttl: 30,
		run: async ({ sport = "nfl", date, season, week, season_type = "regular" }) => {
			let url;
			if (date) url = `${APP}/scores/${sport}/date/${date}`;
			else if (week || season) { const sw = await seasonWeek(sport, season, week); url = `${APP}/scores/${sport}/${season_type}/${sw.season}/${sw.week}`; }
			else url = `${APP}/scores/${sport}/date/${etDate()}`;
			const g = (await get(url, 30)) || [];
			let P = null; if (["golf"].includes(sport)) { try { P = await players(sport); } catch { P = null; } }
			return { sport, date: date || (week || season ? null : etDate()), games: (Array.isArray(g) ? g : []).map((x) => scoreRow(x, P)) };
		},
	},
	get_teams: {
		title: "Teams", description: "All teams in a sport with full name, city, conference/division, colors, and (NFL) bye week, head coach and coordinators.",
		props: { sport: SPORT, team: S("string", { maxLength: 6 }) }, required: [], out: O({ sport: { type: "string" }, teams: A() }), ttl: 86400,
		run: async ({ sport = "nfl", team }) => {
			const t = (await get(`${COM}/teams/${sport}`, 86400)) || [];
			const T = team ? team.toUpperCase() : null;
			return { sport, teams: (Array.isArray(t) ? t : []).filter((x) => !T || String(x.team).toUpperCase() === T).map((x) => ({ team: x.team, abbr: x.abbr || x.team, name: x.name, active: x.active, ...(x.metadata || {}), bye_week: x.metadata?.bye_week ? Number(x.metadata.bye_week) : null, logo_url: `${CDN}/images/team_logos/${sport}/${String(x.team).toLowerCase()}.png` })).sort((a, b) => String(a.team).localeCompare(String(b.team))) };
		},
	},
	get_player_research: {
		title: "Ownership and start rates", description: "How widely each player is rostered and started across Sleeper leagues for a week (or the season): owned % and started %. Available for nfl and nba.",
		props: { sport: SPORT, season: SEASON, week: WEEK, season_type: SEASON_TYPE, player_ids: S("array", { items: { type: "string" }, maxItems: 200 }), limit: LIMIT(500, 50) }, required: [], out: O({ sport: { type: "string" }, season: { type: "string" }, players: A() }), ttl: 900,
		run: async ({ sport = "nfl", season, week, season_type = "regular", player_ids, limit = 50 }) => {
			const sw = await seasonWeek(sport, season, week);
			const w = week || sw.week;
			const [r, P] = await Promise.all([get(`${COM}/players/${sport}/research/${season_type}/${sw.season}/${w}`, 900), players(sport)]);
			let rows = Object.entries(r && typeof r === "object" ? r : {}).map(([id, v]) => ({ ...label(P, id, null, sport), owned: v.owned ?? null, started: v.started ?? null }));
			if (player_ids && player_ids.length) { const want = new Set(player_ids.map(String)); rows = rows.filter((x) => want.has(x.id)); }
			rows.sort((a, b) => (b.owned ?? -1) - (a.owned ?? -1) || a.id.localeCompare(b.id));
			return { sport, season: sw.season, week: w, note: "owned/started are percentages (0-100) of Sleeper leagues", players: rows.slice(0, limit) };
		},
	},
	get_depth_chart: {
		title: "Depth chart", description: "A team's depth chart by position slot (e.g. QB, RB, WR1, WR2, WR3, TE, K, LDE, MLB, LCB, FS for NFL; PG, SG, SF, PF, C for NBA), players in order (1st string first) with names, injury tags and status. Available for nfl and nba.",
		props: { sport: S("string", { enum: ["nfl", "nba"], default: "nfl" }), team: S("string", { minLength: 2, maxLength: 4, description: "Team abbreviation, e.g. KC or LAL" }) }, required: ["team"], out: O({ sport: { type: "string" }, team: { type: "string" }, depth_chart: OBJ }), ttl: 3600,
		run: async ({ sport = "nfl", team }) => {
			const T = team.toUpperCase(); if (!/^[A-Z]{2,4}$/.test(T)) throw new Error("team must be a team abbreviation like KC");
			const [dc, P, wi] = await Promise.all([get(`${APP}/players/${sport}/${T}/depth_chart`, 3600), players(sport), weekInjury(sport)]);
			const wk = wi ? new Proxy({}, { get: (_, id) => { const d = wi.get(id); return d ? { injury: d.injury } : undefined; } }) : null;
			const chart = {};
			for (const [slot, ids] of Object.entries(dc && typeof dc === "object" && !Array.isArray(dc) ? dc : {}).sort(([a], [b]) => a.localeCompare(b))) chart[slot] = (ids || []).map((id, i) => ({ depth: i + 1, ...label(P, String(id), wk, sport) }));
			if (!Object.keys(chart).length) throw new Error(`No ${sport} depth chart for ${T} (check the team abbreviation with get_teams)`);
			return { sport, team: T, depth_chart: chart };
		},
	},
	get_competitions: {
		title: "Soccer competitions", description: "Soccer competitions Sleeper covers (club or international): name, abbreviation, season and stages.",
		props: { sport: S("string", { enum: ["clubsoccer", "intlsoccer"], default: "clubsoccer" }) }, required: [], out: O({ sport: { type: "string" }, competitions: A() }), ttl: 86400,
		run: async ({ sport = "clubsoccer" }) => ({ sport, competitions: ((await get(`${APP}/competitions/${sport}`, 86400)) || []).map((c) => ({ competition: c.competition, name: c.name, abbr: c.abbr, season: c.season, stages: c.stages })) }),
	},
};

function draftSummary(d) {
	return { draft_id: d.draft_id, league_id: d.league_id || null, sport: d.sport, season: d.season, season_type: d.season_type, type: d.type, status: d.status, start_time: d.start_time || null, last_picked: d.last_picked || null, rounds: d.settings?.rounds ?? null, teams: d.settings?.teams ?? null, pick_timer: d.settings?.pick_timer ?? null, budget: d.settings?.budget ?? null, name: d.metadata?.name || null, scoring_type: d.metadata?.scoring_type || null, created: d.created || null };
}
async function matchupsFor(L, week) {
	const wk = await scoredWeek(L, week);
	const [ms, rosters, users, P] = await Promise.all([v1("/league/" + L.league_id + "/matchups/" + wk.w, 30), v1("/league/" + L.league_id + "/rosters"), v1("/league/" + L.league_id + "/users", 300), players(L.sport)]);
	const own = Object.fromEntries((rosters || []).map((r) => [r.roster_id, r.owner_id])); const un = userNames(users);
	const slots = (L.roster_positions || []).filter((x) => !NON_SLOTS.includes(x));
	const side = (x) => {
		const st = (x.starters || []).map((s, i) => ({ slot: slots[i] || null, ...label(P, s, wk.data, L.sport), points: (x.starters_points || [])[i] ?? null }));
		return { roster_id: x.roster_id, owner: (un[own[x.roster_id]] || {}).display_name || null, team_name: (un[own[x.roster_id]] || {}).team_name || null, points: x.custom_points ?? x.points ?? 0, projected: Math.round(st.reduce((a, p) => a + (p.proj || 0), 0) * 100) / 100, starters: st };
	};
	const by = {};
	for (const x of ms || []) { const k = x.matchup_id == null ? "none" : x.matchup_id; (by[k] = by[k] || []).push(side(x)); }
	const matchups = Object.entries(by).filter(([k]) => k !== "none").map(([id, sides]) => ({ matchup_id: Number(id), sides })).sort((a, b) => a.matchup_id - b.matchup_id);
	return { league_id: L.league_id, sport: L.sport, week: wk.w, scoring_format: formatLabel(L.scoring_settings, L.sport), matchups, no_matchup: (by.none || []).map((s) => s.roster_id) };
}
async function statTable(kind, { sport = "nfl", league_id, preset, season, week, whole_season = false, date, season_type = "regular", position, player_ids, limit = 50, offset = 0, include_stats = false }) {
	let ss = null;
	let leaguePos = null; if (league_id) { const L = await league(league_id); ss = L.scoring_settings || {}; sport = L.sport; season = season || L.season; leaguePos = leaguePositions(L); }
	const fmt = ss ? formatLabel(ss, sport) : sport === "nfl" ? { half_ppr: "Half PPR", ppr: "PPR", std: "Standard" }[preset || "half_ppr"] : "Sleeper default points (pts_std, else Sleeper DFS points pts_std_dfs); give league_id for league scoring";
	const POSU = position ? position.toUpperCase() : null;
	let rows, sw = { season: null, week: null };
	if (date && kind === "stats") { rows = await rawRows(`${APP}/stats/${sport}/date/${date}`, 120); const r0 = rows.find((r) => r && r.season); if (r0) sw = { season: String(r0.season), week: r0.week ?? null }; }
	else { sw = await seasonWeek(sport, season, week); if (whole_season) sw.week = null; rows = await rawRows(rowsUrl(kind, sport, sw.season, sw.week, sport === "nfl" ? (POSU ? [POSU] : leaguePos || null) : null, season_type), kind === "proj" ? 300 : 120); }
	let P = {}; try { if (!BIG_SPORTS.includes(sport)) P = await players(sport); } catch { P = {}; }
	const want = player_ids && player_ids.length ? new Set(player_ids.map(String)) : null;
	const key = kind === "proj" ? "proj" : "points";
	const out = [];
	for (const [id, list] of groupRows(rows)) {
		if (want && !want.has(id)) continue;
		if (!POSU && /^TEAM_/.test(id)) continue; // team-total rows (NFL), not players
		const r = list[list.length - 1];
		const p = P[id] || { player_id: id, first_name: r.player?.first_name, last_name: r.player?.last_name, position: r.player?.position, fantasy_positions: r.player?.fantasy_positions, team: r.team };
		const pos = positionsOf(p, sport);
		if (POSU && !pos.includes(POSU) && p.position !== POSU) continue;
		out.push({ id, name: nameOf(p), pos: pos[0] || p.position || null, positions: pos, team: r.team || p.team || null, opp: oppOf(list), injury: r.player?.injury_status || p.injury_status || undefined, week: r.week ?? null, games: list.length, [key]: pointsOf(list, ss, preset, sport), stats: include_stats ? sumStats(list) : undefined });
	}
	out.sort((a, b) => (b[key] ?? -1e9) - (a[key] ?? -1e9) || a.id.localeCompare(b.id));
	return { sport, season: sw.season, week: sw.week, date: date || null, season_type, scoring_format: fmt, scored_with: ss ? "league scoring_settings" : "preset", total_rows: out.length, offset, next_offset: offset + limit < out.length ? offset + limit : null, players: out.slice(offset, offset + limit) };
}
function etDate() { return new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10); }
function scoreSide(m, key) {
	const t = m[key + "_team"] !== undefined ? m[key + "_team"] : m[key];
	const sc = m.score && m.score[key];
	const flat = num(m[key + "_score"]);
	if (t && typeof t === "object") return { team: t.abbr || t.team || null, name: t.name || null, player_id: t.player_id || undefined, seed: t.seed || undefined, score: num(t.score ?? t.points ?? (sc ? sc.score : undefined) ?? flat), winner: sc ? sc.winner : undefined, record: m[key + "_record"] || t.record || undefined };
	return { team: t || null, name: null, score: flat ?? (sc ? num(sc.score) : null), record: m[key + "_record"] || undefined };
}
function scoreRow(x, P) {
	const m = x.metadata || {};
	const row = { game_id: x.game_id || m.game_key || null, sport: x.sport, date: x.date, start_time: x.start_time || null, status: x.status, week: x.week ?? null,
		home: scoreSide(m, "home"), away: scoreSide(m, "away"), period: m.quarter ?? m.period ?? m.half ?? m.inning ?? m.round ?? null, clock: m.time_remaining || m.clock || null,
		is_over: m.is_over ?? (["complete", "closed"].includes(x.status) ? true : null), event: (m.tournament && m.tournament.name) || m.name || m.tournament_name || m.competition || null };
	if (m.score && Array.isArray(m.score.sets)) row.sets = m.score.sets;
	if (m.match_type) row.match_type = m.match_type;
	if (m.players && typeof m.players === "object" && !m.home_team) { // golf/individual events: leaderboard
		row.home = undefined; row.away = undefined;
		row.leaderboard = Object.entries(m.players).map(([id, v]) => ({ player_id: id, name: P && P[id] ? nameOf(P[id]) : null, rank: v.rank ?? null, tied: !!v.tied, total_score: v.total_score ?? null, round_score: v.score ?? null, strokes: v.strokes ?? null, holes: v.holes ?? null, status: v.status || null })).sort((a, b) => (a.rank ?? 9e9) - (b.rank ?? 9e9)).slice(0, 25);
	}
	return row;
}
const num = (v) => (v === undefined || v === null || v === "" ? null : isNaN(Number(v)) ? v : Number(v));

// ---------- advice engine (deterministic, league-scored) ----------
// Max-weight assignment of players to lineup slots (Hungarian algorithm; slots <= players + dummies).
function assign(slots, pool, sport) {
	const n = slots.length; if (!n) return { total: 0, lineup: [] };
	const elig = slots.map((sl) => new Set((SLOT_OK[sport] || {})[sl] || [sl]));
	const cand = pool.filter((p) => p.pts != null && !p.benched);
	const m = cand.length + n; // dummy "empty" columns
	const BIG = 1e7;
	const cost = (i, j) => { if (j >= cand.length) return 0; const p = cand[j]; return p.positions.some((x) => elig[i].has(x)) ? -p.pts : BIG; };
	const u = new Array(n + 1).fill(0), v = new Array(m + 1).fill(0), pcol = new Array(m + 1).fill(0), way = new Array(m + 1).fill(0);
	for (let i = 1; i <= n; i++) {
		pcol[0] = i; let j0 = 0; const minv = new Array(m + 1).fill(Infinity); const used = new Array(m + 1).fill(false);
		do {
			used[j0] = true; const i0 = pcol[j0]; let delta = Infinity, j1 = 0;
			for (let j = 1; j <= m; j++) if (!used[j]) { const cur = cost(i0 - 1, j - 1) - u[i0] - v[j]; if (cur < minv[j]) { minv[j] = cur; way[j] = j0; } if (minv[j] < delta) { delta = minv[j]; j1 = j; } }
			for (let j = 0; j <= m; j++) if (used[j]) { u[pcol[j]] += delta; v[j] -= delta; } else minv[j] -= delta;
			j0 = j1;
		} while (pcol[j0] !== 0);
		do { const j1 = way[j0]; pcol[j0] = pcol[j1]; j0 = j1; } while (j0);
	}
	const lineup = new Array(n).fill(null);
	for (let j = 1; j <= m; j++) if (pcol[j] && j - 1 < cand.length && cost(pcol[j] - 1, j - 1) < BIG) lineup[pcol[j] - 1] = cand[j - 1];
	const total = Math.round(lineup.reduce((a, p) => a + (p ? p.pts : 0), 0) * 100) / 100;
	return { total, lineup: lineup.map((p, i) => ({ slot: slots[i], player: p })) };
}
function lastWeekOf(L) {
	const s = L.settings || {};
	const start = s.playoff_week_start || (L.sport === "nfl" ? 15 : 20);
	const rounds = Math.max(1, Math.ceil(Math.log2(Math.max(2, s.playoff_teams || 6))));
	const rt = s.playoff_round_type || 0;
	const last = start + (rt === 0 ? rounds - 1 : rt === 1 ? rounds : 2 * rounds - 1);
	return L.sport === "nfl" ? Math.min(18, last) : last;
}
const LOCK_BAD = new Set(["Out", "IR", "PUP", "Sus", "Suspended", "NA", "DNR", "COV"]);
async function leagueCtx(league_id, username) {
	const L = await league(league_id);
	const [rosters, users, P, st, u] = await Promise.all([v1("/league/" + league_id + "/rosters"), v1("/league/" + league_id + "/users", 300), players(L.sport), sportState(L.sport), username ? user(username) : null]);
	const me = u ? mine(rosters || [], u.user_id) : null;
	if (username && !me) throw new Error(`${u.display_name || username} has no roster in league ${league_id}`);
	const slots = (L.roster_positions || []).filter((x) => !NON_SLOTS.includes(x));
	const cur = Math.max(1, (st && (st.leg || st.week)) || 1);
	return { L, rosters: rosters || [], un: userNames(users), P, st, u, me, slots, cur, sport: L.sport, ss: L.scoring_settings || {}, positions: leaguePositions(L) };
}
const projCache = new WeakMap();
async function projWeeks(ctx, weeks) {
	let c = projCache.get(ctx); if (!c) { c = new Map(); projCache.set(ctx, c); }
	const season = String(ctx.L.season);
	await Promise.all(weeks.filter((w) => !c.has(w)).map(async (w) => { c.set(w, await weekData("proj", ctx.sport, season, w, ctx.ss, null, ctx.sport === "nfl" ? ctx.positions : null)); }));
	return c;
}
function poolFor(ctx, ids, wd, { avoid = [], locked = null } = {}) {
	const out = [];
	for (const id of ids) {
		if (!id || id === "0") continue;
		const p = ctx.P[id]; const d = wd && wd.get(id);
		const inj = d && d.injury !== undefined ? d.injury : p ? p.injury_status : null;
		let pts = d && d.pts != null ? d.pts : 0;
		const benched = LOCK_BAD.has(inj) || avoid.includes(inj); if (benched) pts = 0;
		out.push({ benched, id, name: p ? nameOf(p) : id, positions: p ? positionsOf(p, ctx.sport) : [], team: p ? p.team || null : null, injury: inj || null, pts, opp: d ? d.opp : null, games: d ? d.games : undefined, locked: locked ? locked.has(id) : false });
	}
	return out;
}
const rosterIds = (r) => [...new Set([...(r.players || [])].filter((x) => !(r.reserve || []).includes(x) && !(r.taxi || []).includes(x)))];
function bestLineup(ctx, poolArr, startersNow) {
	// players whose game has started stay where they are; the rest are optimised around them
	const fixed = new Map(); const locked = poolArr.filter((p) => p.locked);
	if (startersNow) startersNow.forEach((id, i) => { const p = poolArr.find((x) => x.id === id); if (p && p.locked) fixed.set(i, p); });
	const open = ctx.slots.map((s, i) => i).filter((i) => !fixed.has(i));
	const free = poolArr.filter((p) => !p.locked);
	const a = assign(open.map((i) => ctx.slots[i]), free, ctx.sport);
	const lineup = ctx.slots.map((s, i) => (fixed.has(i) ? { slot: s, player: fixed.get(i), locked: true } : null));
	open.forEach((i, k) => (lineup[i] = { slot: ctx.slots[i], player: a.lineup[k].player, locked: false }));
	const total = Math.round(lineup.reduce((x, e) => x + (e.player ? e.player.pts : 0), 0) * 100) / 100;
	return { total, lineup, locked_bench: locked.filter((p) => !(startersNow || []).includes(p.id)).map((p) => p.id) };
}
async function lockedTeams(ctx, week) {
	if (week !== ctx.cur || ctx.sport !== "nfl") return new Set();
	const g = (await get(`${APP}/scores/nfl/regular/${ctx.L.season}/${week}`, 30)) || [];
	const s = new Set();
	for (const x of Array.isArray(g) ? g : []) { const m = x.metadata || {}; if (x.status === "in_progress" || x.status === "complete" || m.is_in_progress || m.is_over) { const h = m.home_team && typeof m.home_team === "object" ? m.home_team.team : m.home_team; const a = m.away_team && typeof m.away_team === "object" ? m.away_team.team : m.away_team; if (h) s.add(h); if (a) s.add(a); } }
	return s;
}
const slim = (p) => (p ? { id: p.id, name: p.name, pos: p.positions[0] || null, positions: p.positions, team: p.team, injury: p.injury || undefined, proj: p.pts, opp: p.opp || undefined, games: p.games > 1 ? p.games : undefined } : null);
async function resolvePlayers(sport, list) {
	const P = await players(sport); const out = [];
	for (const q of list) {
		const s = String(q).trim();
		if (P[s]) { out.push(s); continue; }
		if (P[s.toUpperCase()]) { out.push(s.toUpperCase()); continue; }
		const n = s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, "").trim();
		const hits = Object.values(P).filter((p) => p.active !== false && String(nameOf(p) || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, "").includes(n)).sort((a, b) => (a.search_rank || 9e6) - (b.search_rank || 9e6));
		if (!hits.length) throw new Error(`No player matches "${s}"`);
		const exact = hits.find((p) => String(nameOf(p)).toLowerCase().replace(/[^a-z0-9 ]/g, "") === n);
		out.push(String((exact || hits[0]).player_id));
	}
	return out;
}
function horizonWeeks(ctx, from, through) {
	const last = Math.min(through || lastWeekOf(ctx.L), lastWeekOf(ctx.L));
	const w = []; for (let x = from; x <= Math.max(from, last); x++) w.push(x); return w;
}
const STREAM = ["K", "DEF"];
// first week whose games are mostly still to be played (moves made now count from there)
async function openWeek(ctx) {
	if (ctx.sport !== "nfl") return ctx.cur;
	const started = await lockedTeams(ctx, ctx.cur);
	const g = (await get(`${APP}/scores/nfl/regular/${ctx.L.season}/${ctx.cur}`, 30)) || [];
	const n = (Array.isArray(g) ? g.length : 0) * 2;
	return n && started.size > n / 2 ? ctx.cur + 1 : ctx.cur;
}
const PLIST = S("array", { items: { type: "string" }, minItems: 1, maxItems: 10, description: "Players as Sleeper ids or names, e.g. [\"4046\", \"Josh Allen\"]" });

const advice = {
	optimize_lineup: {
		title: "Optimize lineup", description: "The best legal lineup for a user's team this week (or any week) under the league's own slots and scoring, using league-scored projections. Out/IR/suspended players are benched; players whose game already started stay locked. Returns the lineup, projected total, gain over the current lineup and the exact swaps to make.",
		props: { username: USER, league_id: LID, week: WEEK, avoid_questionable: S("boolean", { default: false, description: "Also bench Questionable/Doubtful players." }) }, required: ["username", "league_id"],
		out: O({ week: { type: "integer" }, optimal_total: { type: "number" }, current_total: { type: "number" }, gain: { type: "number" }, lineup: A(), changes: A() }), ttl: 60,
		run: async ({ username, league_id, week, avoid_questionable = false }) => {
			const ctx = await leagueCtx(league_id, username); const w = week || ctx.cur;
			const [pw, lockT] = await Promise.all([projWeeks(ctx, [w]), lockedTeams(ctx, w)]);
			const wd = pw.get(w); const ids = rosterIds(ctx.me);
			const locked = new Set(ids.filter((id) => ctx.P[id] && lockT.has(ctx.P[id].team)));
			const pool = poolFor(ctx, ids, wd, { avoid: avoid_questionable ? ["Questionable", "Doubtful"] : ["Doubtful"].filter(() => false), locked });
			const startersNow = ctx.me.starters || [];
			const best = bestLineup(ctx, pool, startersNow);
			const byId = Object.fromEntries(pool.map((p) => [p.id, p]));
			const current = ctx.slots.map((s, i) => ({ slot: s, player: byId[startersNow[i]] || null }));
			const curTotal = Math.round(current.reduce((a, e) => a + (e.player ? e.player.pts : 0), 0) * 100) / 100;
			const changes = [];
			best.lineup.forEach((e, i) => { const was = current[i].player; const now = e.player; if ((was && was.id) !== (now && now.id)) changes.push({ slot: e.slot, start: slim(now), instead_of: slim(was), reason: !was ? "fills empty slot" : LOCK_BAD.has(was.injury) ? "current starter is " + was.injury : (now ? now.pts : 0) > (was ? was.pts : 0) ? "higher projection" : "slot reshuffle" }); });
			const bench = pool.filter((p) => !best.lineup.some((e) => e.player && e.player.id === p.id)).sort((a, b) => b.pts - a.pts).map(slim);
			return { league_id, sport: ctx.sport, week: w, scoring_format: formatLabel(ctx.ss, ctx.sport), optimal_total: best.total, current_total: curTotal, gain: Math.round((best.total - curTotal) * 100) / 100, lineup: best.lineup.map((e) => ({ slot: e.slot, locked: e.locked || undefined, ...(slim(e.player) || { id: null, name: null }) })), bench, changes, note: ctx.sport === "nba" ? "NBA lineups are set daily; this uses each player's projected total for the week." : undefined };
		},
	},
	preview_matchup: {
		title: "Matchup preview", description: "A user's matchup for a week: both teams' best possible lineups and current lineups with league-scored projections, the projected margin, a rough win chance, and the slot-by-slot edges.",
		props: { username: USER, league_id: LID, week: WEEK }, required: ["username", "league_id"],
		out: O({ week: { type: "integer" }, you: OBJ, opponent: NUL("object"), projected_margin: NUL("number"), win_probability: NUL("number") }), ttl: 60,
		run: async ({ username, league_id, week }) => {
			const ctx = await leagueCtx(league_id, username); const w = week || ctx.cur;
			const [pw, ms] = await Promise.all([projWeeks(ctx, [w]), v1("/league/" + league_id + "/matchups/" + w, 30)]);
			const wd = pw.get(w);
			const mineM = (ms || []).find((x) => x.roster_id === ctx.me.roster_id);
			const oppM = mineM && mineM.matchup_id != null ? (ms || []).find((x) => x.matchup_id === mineM.matchup_id && x.roster_id !== ctx.me.roster_id) : null;
			const side = (r, m) => {
				const pool = poolFor(ctx, rosterIds(r), wd); const byId = Object.fromEntries(pool.map((p) => [p.id, p]));
				const best = assign(ctx.slots, pool, ctx.sport);
				const cur = ctx.slots.map((s, i) => ({ slot: s, player: byId[(r.starters || [])[i]] || null }));
				const curT = Math.round(cur.reduce((a, e) => a + (e.player ? e.player.pts : 0), 0) * 100) / 100;
				return { roster_id: r.roster_id, owner: (ctx.un[r.owner_id] || {}).display_name || null, points_so_far: m ? m.custom_points ?? m.points ?? 0 : null, current_projected: curT, best_projected: best.total, current_lineup: cur.map((e) => ({ slot: e.slot, ...(slim(e.player) || { id: null, name: null }) })), best_lineup: best.lineup.map((e) => ({ slot: e.slot, ...(slim(e.player) || { id: null, name: null }) })) };
			};
			const you = side(ctx.me, mineM);
			const oppR = oppM ? ctx.rosters.find((r) => r.roster_id === oppM.roster_id) : null;
			const opp = oppR ? side(oppR, oppM) : null;
			let margin = null, prob = null, edges = [];
			if (opp) {
				margin = Math.round((you.best_projected - opp.current_projected) * 100) / 100;
				const sd = ctx.sport === "nfl" ? 26 : Math.max(20, 0.12 * (you.best_projected + opp.current_projected) / 2); // typical weekly score spread
				prob = Math.round(1000 / (1 + Math.exp(-1.702 * margin / sd))) / 1000;
				edges = ctx.slots.map((s, i) => { const a = you.best_lineup[i], b = opp.current_lineup[i]; return { slot: s, you: a.name, you_proj: a.proj ?? 0, opponent: b.name, opponent_proj: b.proj ?? 0, edge: Math.round(((a.proj ?? 0) - (b.proj ?? 0)) * 100) / 100 }; });
			}
			return { league_id, sport: ctx.sport, week: w, scoring_format: formatLabel(ctx.ss, ctx.sport), you, opponent: opp, projected_margin: margin, win_probability: prob, win_probability_basis: opp ? "logistic on projected margin (your best lineup vs their current lineup), weekly spread ~" + (ctx.sport === "nfl" ? 26 : "12% of totals") + " pts" : undefined, slot_edges: edges };
		},
	},
	get_ros_projections: {
		title: "Rest-of-season projections", description: "League-scored projections for every remaining week through the league's last playoff week (or a chosen week): per-week points and the total, for given players or the best at a position. Byes count as 0.",
		props: { league_id: LID, players: { ...PLIST, maxItems: 25 }, position: POS, from_week: WEEK, through_week: WEEK, limit: LIMIT(100, 20) }, required: ["league_id"],
		out: O({ league_id: { type: "string" }, weeks: A({ type: "integer" }), players: A() }), ttl: 300,
		run: async ({ league_id, players: pl, position, from_week, through_week, limit = 20 }) => {
			const ctx = await leagueCtx(league_id); const weeks = horizonWeeks(ctx, from_week || (await openWeek(ctx)), through_week);
			const pw = await projWeeks(ctx, weeks);
			let ids;
			if (pl && pl.length) ids = await resolvePlayers(ctx.sport, pl);
			else { const POSU = position ? position.toUpperCase() : null; ids = [...new Set(weeks.flatMap((w) => pw.get(w).ids()))].filter((id) => ctx.P[id] && (!POSU || positionsOf(ctx.P[id], ctx.sport).includes(POSU)) && !/^TEAM_/.test(id)); }
			const own = new Map(); for (const r of ctx.rosters) for (const x of [...(r.players || []), ...(r.reserve || []), ...(r.taxi || [])]) own.set(x, r.roster_id);
			const rows = ids.map((id) => { const per = weeks.map((w) => { const d = pw.get(w).get(id); return { week: w, proj: d && d.pts != null ? d.pts : 0, opp: d ? d.opp : null }; }); return { ...label(ctx.P, id, null, ctx.sport), total: Math.round(per.reduce((a, x) => a + x.proj, 0) * 100) / 100, per_week: per, rostered_by: own.get(id) ?? null, owner: own.has(id) ? (ctx.un[(ctx.rosters.find((r) => r.roster_id === own.get(id)) || {}).owner_id] || {}).display_name || null : null, free_agent: !own.has(id) }; });
			rows.sort((a, b) => b.total - a.total || a.id.localeCompare(b.id));
			return { league_id, sport: ctx.sport, scoring_format: formatLabel(ctx.ss, ctx.sport), weeks, players: rows.slice(0, pl && pl.length ? rows.length : limit) };
		},
	},
	compare_players: {
		title: "Compare players", description: "Side-by-side comparison of 2-10 players in a league's scoring (or a preset): this week's projection and opponent, rest-of-season projection, last 3 weeks and season points, injury, ownership %, and who rosters them in the league.",
		props: { players: { ...PLIST, minItems: 2 }, league_id: LID, sport: SPORT, preset: S("string", { enum: ["half_ppr", "ppr", "std"] }) }, required: ["players"],
		out: O({ players: A(), best_this_week: NUL("string"), best_rest_of_season: NUL("string") }), ttl: 300,
		run: async ({ players: pl, league_id, sport = "nfl", preset }) => {
			let ctx = null, ss = null; if (league_id) { ctx = await leagueCtx(league_id); sport = ctx.sport; ss = ctx.ss; }
			if (!ctx && sport !== "nfl") throw new Error("For " + sport + " give a league_id so players are compared in that league's scoring (Sleeper publishes no default " + sport + " fantasy points).");
			const ids = await resolvePlayers(sport, pl);
			const { season, week: cur } = await seasonWeek(sport, ctx ? ctx.L.season : null);
			const P = await players(sport);
			const pastW = [cur - 3, cur - 2, cur - 1].filter((w) => w >= 1);
			const open = ctx ? await openWeek(ctx) : cur; const futW = ctx ? horizonWeeks(ctx, open) : [cur];
			const ssOrNull = ss;
			const wk = async (kind, w) => weekData(kind, sport, season, w, ssOrNull, preset, sport === "nfl" ? (ctx ? ctx.positions : NFL_ALL) : null);
			const [projs, stats, research] = await Promise.all([Promise.all(futW.map((w) => wk("proj", w))), Promise.all(pastW.map((w) => wk("stats", w))), ["nfl", "nba"].includes(sport) ? get(`${COM}/players/${sport}/research/regular/${season}/${cur}`, 900).catch(() => null) : null]);
			const own = new Map(); if (ctx) for (const r of ctx.rosters) for (const x of [...(r.players || []), ...(r.reserve || []), ...(r.taxi || [])]) own.set(x, r.roster_id);
			const rows = ids.map((id) => {
				const d0 = projs[0].get(id);
				const ros = Math.round(projs.reduce((a, wd) => a + ((wd.get(id) || {}).pts || 0), 0) * 100) / 100;
				const last = pastW.map((w, i) => ({ week: w, points: (stats[i].get(id) || {}).pts ?? 0 }));
				return { ...label(P, id, null, sport), injury: d0 ? d0.injury || undefined : P[id]?.injury_status || undefined, this_week: { week: futW[0], proj: d0 ? d0.pts ?? 0 : 0, opp: d0 ? d0.opp : null }, rest_of_season: { weeks: futW.length, proj: ros, per_week_avg: futW.length ? Math.round((ros / futW.length) * 100) / 100 : null }, last_3_weeks: last, last_3_avg: last.length ? Math.round((last.reduce((a, x) => a + x.points, 0) / last.length) * 100) / 100 : null, owned_pct: research && research[id] ? research[id].owned ?? null : null, started_pct: research && research[id] ? research[id].started ?? null : null, ...(ctx ? { rostered_by: own.get(id) ?? null, owner: own.has(id) ? (ctx.un[(ctx.rosters.find((r) => r.roster_id === own.get(id)) || {}).owner_id] || {}).display_name || null : null } : {}) };
			});
			const top = (f) => { const s = [...rows].sort((a, b) => f(b) - f(a)); return s.length ? s[0].name : null; };
			return { sport, season, week: futW[0], scoring_format: ctx ? formatLabel(ss, sport) : sport === "nfl" ? { half_ppr: "Half PPR", ppr: "PPR", std: "Standard" }[preset || "half_ppr"] : "Sleeper default points", players: rows, best_this_week: top((r) => r.this_week.proj || 0), best_rest_of_season: top((r) => r.rest_of_season.proj || 0) };
		},
	},
	analyze_trade: {
		title: "Analyze trade", description: "Evaluates a trade for both teams in a league: rest-of-season projected points of the players moving, and the change in each team's best-lineup points for every remaining week (the number that decides who wins). Give the players you send and receive; the other team is found automatically.",
		props: { username: USER, league_id: LID, give: PLIST, get: PLIST, through_week: WEEK }, required: ["username", "league_id", "give", "get"],
		out: O({ verdict: { type: "string" }, you: OBJ, partner: OBJ, weeks: A({ type: "integer" }) }), ttl: 120,
		run: async ({ username, league_id, give, get: recv, through_week }) => {
			const ctx = await leagueCtx(league_id, username);
			const [gIds, rIds] = await Promise.all([resolvePlayers(ctx.sport, give), resolvePlayers(ctx.sport, recv)]);
			const myAll = new Set([...(ctx.me.players || [])]);
			const notMine = gIds.filter((id) => !myAll.has(id)); if (notMine.length) throw new Error("Not on your roster: " + notMine.map((id) => nameOf(ctx.P[id] || { full_name: id })).join(", "));
			const partners = new Set(rIds.map((id) => (ctx.rosters.find((r) => (r.players || []).includes(id)) || {}).roster_id));
			if (partners.has(undefined)) throw new Error("Not on any roster in this league: " + rIds.filter((id) => !ctx.rosters.some((r) => (r.players || []).includes(id))).map((id) => nameOf(ctx.P[id] || { full_name: id })).join(", ") + " (free agents are added, not traded for)");
			if (partners.size !== 1) throw new Error("The players you receive must all come from one team");
			const pr = ctx.rosters.find((r) => r.roster_id === [...partners][0]); if (pr.roster_id === ctx.me.roster_id) throw new Error("Those players are already yours");
			const weeks = horizonWeeks(ctx, await openWeek(ctx), through_week); const pw = await projWeeks(ctx, weeks);
			const evalTeam = (r, out, inn) => {
				const before = rosterIds(r); const after = [...before.filter((x) => !out.includes(x)), ...inn];
				const per = weeks.map((w) => { const wd = pw.get(w); const b = assign(ctx.slots, poolFor(ctx, before, wd), ctx.sport).total; const a = assign(ctx.slots, poolFor(ctx, after, wd), ctx.sport).total; return { week: w, before: b, after: a, change: Math.round((a - b) * 100) / 100 }; });
				return { roster_id: r.roster_id, owner: (ctx.un[r.owner_id] || {}).display_name || null, lineup_points_change: Math.round(per.reduce((x, y) => x + y.change, 0) * 100) / 100, per_week: per, roster_size_after: before.length - out.filter((x) => before.includes(x)).length + inn.length };
			};
			const ros = (ids) => ids.map((id) => ({ ...label(ctx.P, id, null, ctx.sport), ros_proj: Math.round(weeks.reduce((a, w) => a + ((pw.get(w).get(id) || {}).pts || 0), 0) * 100) / 100 }));
			const you = { ...evalTeam(ctx.me, gIds, rIds), send: ros(gIds), receive: ros(rIds) };
			const partner = { ...evalTeam(pr, rIds, gIds), send: ros(rIds), receive: ros(gIds) };
			you.ros_value_sent = Math.round(you.send.reduce((a, p) => a + p.ros_proj, 0) * 100) / 100; you.ros_value_received = Math.round(you.receive.reduce((a, p) => a + p.ros_proj, 0) * 100) / 100;
			const d = you.lineup_points_change, e = partner.lineup_points_change;
			const verdict = d > 2 && e > 2 ? "Win-win: both lineups improve" : d > 2 ? `Good for you: +${d} lineup points through week ${weeks[weeks.length - 1]}` : d < -2 ? `Bad for you: ${d} lineup points through week ${weeks[weeks.length - 1]}` : "About even for your lineup";
			const limit = (ctx.L.roster_positions || []).filter((x) => x !== "IR" && x !== "TAXI").length;
			const warnings = []; if (you.roster_size_after > limit) warnings.push(`You would have ${you.roster_size_after} players for ${limit} spots: you must drop ${you.roster_size_after - limit}.`); if (partner.roster_size_after > limit) warnings.push(`The other team would need to drop ${partner.roster_size_after - limit}.`);
			const ddl = (ctx.L.settings || {}).trade_deadline; if (ddl && ctx.cur > ddl) warnings.push(`The league's trade deadline (week ${ddl}) has passed.`);
			return { league_id, sport: ctx.sport, scoring_format: formatLabel(ctx.ss, ctx.sport), weeks, verdict, you, partner, warnings, method: "Best legal lineup each remaining week (league slots and scoring), before vs after the trade" };
		},
	},
	suggest_waivers: {
		title: "Suggest waiver moves", description: "Ranked add/drop moves for a user's team: each free agent paired with the drop that most improves the best-lineup points over the rest of the season (this week only for K and DEF, which are streamed), plus a FAAB bid suggestion in FAAB leagues. Never suggests dropping an IR or taxi player.",
		props: { username: USER, league_id: LID, positions: S("array", { items: { type: "string" }, maxItems: 9, description: "Limit to these positions (default: every position the league starts)" }), through_week: WEEK, limit: LIMIT(20, 5), protect: S("array", { items: { type: "string" }, maxItems: 20, description: "Players (ids or names) never to drop" }) }, required: ["username", "league_id"],
		out: O({ week: { type: "integer" }, moves: A(), faab_remaining: NUL("number") }), ttl: 120,
		run: async ({ username, league_id, positions: posArg, through_week, limit = 5, protect = [] }) => {
			const ctx = await leagueCtx(league_id, username);
			const weeks = horizonWeeks(ctx, await openWeek(ctx), through_week); const pw = await projWeeks(ctx, weeks);
			const protectIds = new Set(protect.length ? await resolvePlayers(ctx.sport, protect) : []);
			const taken = new Set(); for (const r of ctx.rosters) for (const x of [...(r.players || []), ...(r.reserve || []), ...(r.taxi || [])]) taken.add(x);
			const POS = (posArg && posArg.length ? posArg.map((x) => x.toUpperCase()) : ctx.positions);
			const mineIds = rosterIds(ctx.me);
			const spots = (ctx.L.roster_positions || []).filter((x) => x !== "IR" && x !== "TAXI").length;
			const openSpot = (ctx.me.players || []).length - (ctx.me.reserve || []).length - (ctx.me.taxi || []).length < spots;
			const sum = (ids, ws, onlyFirst) => Math.round(ws.reduce((a, w, i) => a + assign(ctx.slots, poolFor(ctx, onlyFirst && i > 0 ? ids.filter((x) => x !== onlyFirst) : ids, pw.get(w)), ctx.sport).total, 0) * 100) / 100; // onlyFirst: a streamer kept for the first week only
			const cands = [];
			for (const pos of POS) {
				const stream = ctx.sport === "nfl" && STREAM.includes(pos); const ws = stream ? [weeks[0]] : weeks;
				const fa = [];
				for (const id of new Set(ws.flatMap((w) => pw.get(w).ids()))) {
					if (taken.has(id) || /^TEAM_/.test(id)) continue; const p = ctx.P[id]; if (!p) continue;
					if (!positionsOf(p, ctx.sport).includes(pos)) continue; if (p.position !== "DEF" && (!p.team || p.active === false)) continue;
					const d0 = pw.get(weeks[0]).get(id); if (d0 && LOCK_BAD.has(d0.injury)) continue;
					fa.push({ id, v: ws.reduce((a, w) => a + ((pw.get(w).get(id) || {}).pts || 0), 0) });
				}
				fa.sort((a, b) => b.v - a.v || a.id.localeCompare(b.id));
				for (const f of fa.slice(0, 6)) cands.push({ id: f.id, pos, stream, ws: weeks });
			}
			const base = new Map(); const baseFor = (ws) => { const k = ws.join(","); if (!base.has(k)) base.set(k, sum(mineIds, ws)); return base.get(k); };
			const moves = [];
			for (const c of cands) {
				const b = baseFor(c.ws); let best = null;
				const drops = openSpot ? [null, ...mineIds] : mineIds;
				for (const d of drops) {
					if (d && protectIds.has(d)) continue;
					const after = [...mineIds.filter((x) => x !== d), c.id];
					const g = Math.round((sum(after, c.ws, c.stream ? c.id : null) - b) * 100) / 100;
					if (!best || g > best.gain + 1e-9 || (Math.abs(g - best.gain) < 1e-9 && d && best.drop && (pw.get(c.ws[0]).get(d)?.pts || 0) < (pw.get(c.ws[0]).get(best.drop)?.pts || 0))) best = { drop: d, gain: g };
				}
				if (best && best.gain > 0.05) moves.push({ add: c.id, pos: c.pos, stream: c.stream, horizon_weeks: c.ws, drop: best.drop, gain: best.gain, gain_this_week: Math.round((assign(ctx.slots, poolFor(ctx, [...mineIds.filter((x) => x !== best.drop), c.id], pw.get(weeks[0])), ctx.sport).total - assign(ctx.slots, poolFor(ctx, mineIds, pw.get(weeks[0])), ctx.sport).total) * 100) / 100, base: b });
			}
			moves.sort((a, b) => b.gain - a.gain || a.add.localeCompare(b.add));
			const s = ctx.L.settings || {}; const faab = s.waiver_type === 2; const remaining = faab ? Math.max(0, (s.waiver_budget || 100) - ((ctx.me.settings || {}).waiver_budget_used || 0)) : null;
			const used = new Set(); const out = [];
			for (const m of moves) {
				if (used.has(m.add) || (m.drop && used.has("d" + m.drop))) continue; used.add(m.add); if (m.drop) used.add("d" + m.drop);
				const share = m.base > 0 ? m.gain / m.base : 0;
				const bid = faab ? Math.min(remaining, Math.max(s.waiver_bid_min || 0, m.stream ? Math.round(remaining * Math.min(0.05, share * 2)) : Math.round(remaining * Math.min(0.5, share * 6)))) : null;
				out.push({ add: label(ctx.P, m.add, wkProxy(pw.get(weeks[0])), ctx.sport), drop: m.drop ? label(ctx.P, m.drop, wkProxy(pw.get(weeks[0])), ctx.sport) : null, position: m.pos, streaming: m.stream, horizon: m.stream ? `streamed for week ${m.horizon_weeks[0]}; the drop is judged over weeks ${m.horizon_weeks[0]}-${m.horizon_weeks[m.horizon_weeks.length - 1]}` : `weeks ${m.horizon_weeks[0]}-${m.horizon_weeks[m.horizon_weeks.length - 1]}`, lineup_gain: m.gain, lineup_gain_this_week: m.gain_this_week, faab_bid: bid });
				if (out.length >= limit) break;
			}
			const note = out.length ? undefined : `No free agent improves your best lineup in weeks ${weeks[0]}-${weeks[weeks.length - 1]} (K/DEF: week ${weeks[0]}). Your roster already beats the waiver wire; check again after injuries or byes.`;
			return { league_id, sport: ctx.sport, week: weeks[0], note, scoring_format: formatLabel(ctx.ss, ctx.sport), waiver_type: { 0: "rolling", 1: "reverse standings", 2: "FAAB" }[s.waiver_type] ?? null, faab_remaining: remaining, open_roster_spot: openSpot, moves: out, method: "Best legal lineup each week with vs without the move; bid = share of remaining FAAB scaled by the move's share of your rest-of-season lineup points (max 50%, streamers max 5%)" };
		},
	},
};
Object.assign(tools, advice);

// ---------- prompts ----------
const PROMPTS = {
	weekly_checkup: { title: "Weekly checkup", description: "Lineup, matchup and waiver plan for this week", arguments: [{ name: "username", description: "Sleeper username", required: true }, { name: "league_id", description: "League id (optional: picked from the user's leagues)", required: false }],
		text: (a) => `My Sleeper username is ${a.username}.${a.league_id ? " League id " + a.league_id + "." : " Find my league with get_user_leagues (ask me if I have more than one)."} Do my weekly checkup: 1) optimize_lineup and list the exact swaps, 2) preview_matchup with the projected margin and win chance, 3) suggest_waivers with FAAB bids, 4) flag any injured starters. Keep it short and use my league's scoring.` },
	trade_check: { title: "Trade check", description: "Is this trade good for my team?", arguments: [{ name: "username", required: true, description: "Sleeper username" }, { name: "league_id", required: true, description: "League id" }, { name: "give", required: true, description: "Players I send, comma separated" }, { name: "get", required: true, description: "Players I receive, comma separated" }],
		text: (a) => `My Sleeper username is ${a.username}, league ${a.league_id}. Use analyze_trade with give = [${a.give}] and get = [${a.get}], then compare_players for the main players involved. Tell me whether to accept, how much it changes my lineup points for the rest of the season, and any roster or deadline warnings.` },
	waiver_plan: { title: "Waiver plan", description: "Who to pick up and drop, with bids", arguments: [{ name: "username", required: true, description: "Sleeper username" }, { name: "league_id", required: true, description: "League id" }],
		text: (a) => `My Sleeper username is ${a.username}, league ${a.league_id}. Run suggest_waivers and give me the top moves as "Add X, drop Y, bid $Z" with one line of reasoning each (rest-of-season gain, or this week only for K/DEF streamers).` },
};
const PROMPT_ORDER = Object.keys(PROMPTS).sort();

// ---------- input validation (JSON Schema subset used above) ----------
function validate(t, args) {
	if (typeof args !== "object" || args === null || Array.isArray(args)) return "arguments must be an object";
	for (const r of t.required) if (args[r] === undefined || args[r] === null || args[r] === "") return "Missing required argument: " + r;
	for (const [k, v] of Object.entries(args)) {
		const sc = t.props[k]; if (!sc) return "Unknown argument: " + k + ". Allowed: " + (Object.keys(t.props).join(", ") || "none");
		if (v === null || v === undefined) continue;
		if (sc.type === "integer" && !Number.isInteger(v)) return k + " must be an integer";
		if (sc.type === "integer" && ((sc.minimum !== undefined && v < sc.minimum) || (sc.maximum !== undefined && v > sc.maximum))) return `${k} must be between ${sc.minimum} and ${sc.maximum}`;
		if (sc.type === "string" && typeof v !== "string") return k + " must be a string";
		if (sc.type === "string" && sc.maxLength && v.length > sc.maxLength) return k + " is too long";
		if (sc.type === "string" && sc.pattern && !new RegExp(sc.pattern).test(v)) return `${k} has the wrong format (${sc.description || sc.pattern})`;
		if (sc.type === "boolean" && typeof v !== "boolean") return k + " must be true or false";
		if (sc.type === "array" && (!Array.isArray(v) || v.some((x) => typeof x !== "string"))) return k + " must be a list of strings";
		if (sc.type === "array" && sc.maxItems && v.length > sc.maxItems) return k + " may have at most " + sc.maxItems + " items";
		if (sc.type === "array" && sc.minItems && v.length < sc.minItems) return k + " needs at least " + sc.minItems + " items";
		if (sc.enum && !sc.enum.includes(v)) return `${k} must be one of ${sc.enum.join(", ")}`;
	}
	return null;
}
const strip = (o) => JSON.parse(JSON.stringify(o)); // drop undefined
const TOOL_ORDER = Object.keys(tools).sort(); // advice tools are merged above
function toolDefs(modern) {
	return TOOL_ORDER.map((name) => {
		const t = tools[name];
		const d = { name, title: t.title, description: t.description, inputSchema: { type: "object", properties: t.props, required: t.required, additionalProperties: false }, annotations: { title: t.title, ...RO } };
		d.outputSchema = t.out;
		return d;
	});
}

// ---------- JSON-RPC ----------
const SERVER_INFO = { name: NAME, title: "Sleeper (unofficial, read-only)", version: VERSION, description: "Unofficial read-only MCP server for Sleeper fantasy sports data", websiteUrl: "https://sleeper.com" };
const META_V = "io.modelcontextprotocol/protocolVersion";
class RpcError extends Error { constructor(code, message, data, http = 200) { super(message); this.code = code; this.data = data; this.http = http; } }
const resultMeta = (modern) => (modern ? { _meta: { "io.modelcontextprotocol/serverInfo": { name: NAME, version: VERSION } } } : {});
async function callTool(params, modern) {
	const name = params && params.name;
	const t = tools[name];
	if (!t) throw new RpcError(-32602, "Unknown tool: " + name, { available: TOOL_ORDER });
	const args = (params && params.arguments) || {};
	const bad = validate(t, args);
	if (bad) return { content: [{ type: "text", text: bad }], isError: true };
	try {
		const data = strip(await t.run(args));
		return { content: [{ type: "text", text: JSON.stringify(data) }], structuredContent: data, isError: false };
	} catch (e) {
		return { content: [{ type: "text", text: String((e && e.message) || e) }], isError: true };
	}
}
async function dispatch(method, params, modern, version) {
	switch (method) {
		case "server/discover":
			return { supportedVersions: SUPPORTED, capabilities: { tools: {}, prompts: {} }, instructions: INSTRUCTIONS, ttlMs: 3600000, cacheScope: "public" };
		case "initialize": {
			if (modern) throw new RpcError(-32601, "initialize is not part of protocol " + version + "; send requests directly or call server/discover", null, 404);
			const want = params && params.protocolVersion;
			return { protocolVersion: LEGACY.includes(want) ? want : LEGACY[0], capabilities: { tools: { listChanged: false }, prompts: { listChanged: false } }, serverInfo: SERVER_INFO, instructions: INSTRUCTIONS };
		}
		case "ping":
			if (modern) throw new RpcError(-32601, "Method not found: ping", null, 404);
			return {};
		case "tools/list":
			return modern ? { tools: toolDefs(true), ttlMs: 3600000, cacheScope: "public" } : { tools: toolDefs(false) };
		case "tools/call":
			return callTool(params, modern);
		case "prompts/list": {
			const prompts = PROMPT_ORDER.map((name) => ({ name, title: PROMPTS[name].title, description: PROMPTS[name].description, arguments: PROMPTS[name].arguments }));
			return modern ? { prompts, ttlMs: 3600000, cacheScope: "public" } : { prompts };
		}
		case "prompts/get": {
			const pr = PROMPTS[params && params.name];
			if (!pr) throw new RpcError(-32602, "Unknown prompt: " + (params && params.name), { available: PROMPT_ORDER });
			const a = (params && params.arguments) || {};
			for (const x of pr.arguments) if (x.required && !a[x.name]) throw new RpcError(-32602, "Missing required prompt argument: " + x.name);
			return { description: pr.description, messages: [{ role: "user", content: { type: "text", text: pr.text(a) } }] };
		}
		case "resources/list": case "resources/templates/list":
			if (modern) throw new RpcError(-32601, "Method not found: " + method + " (this server offers tools and prompts)", null, 404);
			return method === "resources/list" ? { resources: [] } : { resourceTemplates: [] };
		case "logging/setLevel":
			if (modern) throw new RpcError(-32601, "Method not found: " + method, null, 404);
			return {};
		default:
			throw new RpcError(-32601, "Method not found: " + method, null, modern ? 404 : 200);
	}
}
const rpcErr = (id, e) => ({ jsonrpc: "2.0", id: id ?? null, error: { code: e.code, message: e.message, ...(e.data !== undefined && e.data !== null ? { data: e.data } : {}) } });
function decodeHeader(v) {
	if (v == null) return null;
	const m = /^=\?base64\?(.*)\?=$/.exec(v);
	if (!m) return v;
	try { return new TextDecoder().decode(Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0))); } catch { return undefined; }
}
// returns {status, body}
async function handleMessage(msg, headers) {
	if (!msg || typeof msg !== "object" || Array.isArray(msg) || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") return { status: 400, body: rpcErr(msg && msg.id, new RpcError(-32600, "Invalid Request")) };
	const { id, method } = msg; const params = msg.params || {};
	const metaV = params && params._meta && params._meta[META_V];
	const hdrV = headers.get("mcp-protocol-version");
	const modern = method !== "initialize" && (metaV !== undefined || MODERN.includes(hdrV));
	if (id === undefined) return { status: 202, body: null }; // notification (legacy notifications/initialized etc.)
	try {
		if (modern) {
			if (typeof metaV !== "string") throw new RpcError(-32020, "Header mismatch: request _meta is missing " + META_V, null, 400);
			if (!SUPPORTED.includes(metaV) || LEGACY.includes(metaV)) {
				if (!SUPPORTED.includes(metaV)) throw new RpcError(-32022, "Unsupported protocol version", { supported: SUPPORTED, requested: metaV }, 400);
			}
			if (!MODERN.includes(metaV)) throw new RpcError(-32022, "Protocol version " + metaV + " uses the initialize handshake; send initialize first or use 2026-07-28", { supported: SUPPORTED, requested: metaV }, 400);
			if (hdrV == null) throw new RpcError(-32020, "Header mismatch: MCP-Protocol-Version header is required", null, 400);
			if (hdrV !== metaV) throw new RpcError(-32020, `Header mismatch: MCP-Protocol-Version header '${hdrV}' does not match body value '${metaV}'`, null, 400);
			const hm = headers.get("mcp-method");
			if (hm == null) throw new RpcError(-32020, "Header mismatch: Mcp-Method header is required", null, 400);
			if (hm !== method) throw new RpcError(-32020, `Header mismatch: Mcp-Method header '${hm}' does not match body value '${method}'`, null, 400);
			if (["tools/call", "resources/read", "prompts/get"].includes(method)) {
				const want = method === "resources/read" ? params.uri : params.name; const hn = decodeHeader(headers.get("mcp-name"));
				if (hn == null) throw new RpcError(-32020, "Header mismatch: Mcp-Name header is required for " + method, null, 400);
				if (hn !== want) throw new RpcError(-32020, `Header mismatch: Mcp-Name header '${headers.get("mcp-name")}' does not match body value '${want}'`, null, 400);
			}
		} else if (hdrV && !SUPPORTED.includes(hdrV)) {
			throw new RpcError(-32022, "Unsupported protocol version", { supported: SUPPORTED, requested: hdrV }, 400);
		}
		const result = await dispatch(method, params, modern, metaV);
		return { status: 200, body: { jsonrpc: "2.0", id, result: modern ? { resultType: "complete", ...result, ...resultMeta(true) } : result } };
	} catch (e) {
		if (!(e instanceof RpcError)) e = new RpcError(-32603, "Internal error: " + String((e && e.message) || e));
		return { status: modern || e.code === -32022 ? e.http || 200 : 200, body: rpcErr(id, e) };
	}
}
function originOk(o) {
	if (!o) return true;
	try { const u = new URL(o); return u.protocol === "https:" || u.hostname === "localhost" || u.hostname === "127.0.0.1"; } catch { return false; }
}
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Accept, Authorization, MCP-Protocol-Version, Mcp-Method, Mcp-Name, Mcp-Session-Id, Last-Event-ID", "Access-Control-Expose-Headers": "MCP-Protocol-Version" };
const J = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...CORS } });
const app = {
	async serve(request) {
		const url = new URL(request.url);
		if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
		if (url.pathname === "/" || url.pathname === "/health") return J({ name: NAME, version: VERSION, endpoint: "/mcp", protocol_versions: SUPPORTED, tools: TOOL_ORDER, unofficial: true, source: "https://docs.sleeper.com" });
		if (url.pathname === "/.well-known/mcp/server-card.json" || url.pathname === "/.well-known/mcp.json") return J({ serverInfo: SERVER_INFO, endpoint: url.origin + "/mcp", transport: "streamable-http", supportedVersions: SUPPORTED, authentication: { required: false }, capabilities: { tools: {} }, tools: toolDefs(true).map((t) => ({ name: t.name, title: t.title, description: t.description })) });
		if (url.pathname !== "/mcp") return new Response("Not found. MCP endpoint: /mcp", { status: 404, headers: CORS });
		if (!originOk(request.headers.get("origin"))) return J({ jsonrpc: "2.0", error: { code: -32600, message: "Forbidden origin" } }, 403);
		if (request.method === "GET" || request.method === "DELETE") return new Response("Method Not Allowed: this server is stateless and does not open GET streams. POST JSON-RPC to /mcp.", { status: 405, headers: { Allow: "POST, OPTIONS", ...CORS } });
		if (request.method !== "POST") return new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST, OPTIONS", ...CORS } });
		let body;
		try { body = await request.json(); } catch { return J(rpcErr(null, new RpcError(-32700, "Parse error")), 400); }
		if (Array.isArray(body)) { // legacy (2025-03-26) batches; not allowed in 2025-06-18+ but harmless to serve
			if (!body.length) return J(rpcErr(null, new RpcError(-32600, "Invalid Request")), 400);
			const outs = (await Promise.all(body.map((m) => handleMessage(m, request.headers)))).map((o) => o.body).filter(Boolean);
			return outs.length ? J(outs) : new Response(null, { status: 202, headers: CORS });
		}
		const { status, body: out } = await handleMessage(body, request.headers);
		if (!out) return new Response(null, { status: 202, headers: CORS });
		return J(out, status);
	},
};
export default { fetch: (request) => scope.run(newScope(), () => app.serve(request)) };
