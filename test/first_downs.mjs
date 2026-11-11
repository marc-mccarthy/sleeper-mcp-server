// NFL projected first downs: Sleeper sends yards/10; the worker re-estimates them at measured per-position rates.
// Rates in src/worker.js FD_PER_YD = sum(fd)/sum(yd) over Sleeper's actual 2023-25 regular-season stats, weeks 1-18.
import fs from "fs";
const realFetch = globalThis.fetch;
let stub = null;
globalThis.fetch = async (url, init) => (stub ? stub(String(url)) : realFetch(url, init));
const src = fs.readFileSync(new URL("../src/worker.js", import.meta.url), "utf8");
const mod = await import("data:text/javascript," + encodeURIComponent(src + "\nexport const __t = { fixFirstDowns, rawRows, rowsUrl, scoreStats, FD_PER_YD };"));
const { fixFirstDowns, rawRows, rowsUrl, scoreStats, FD_PER_YD } = mod.__t;
let bad = 0;
const check = (name, ok, got) => { if (!ok) bad++; console.log(ok ? "ok " : "BAD", name, ok ? "" : JSON.stringify(got)); };
const near = (a, b) => Math.abs(a - b) < 1e-9;

const rb = fixFirstDowns({ rec_yd: 50, rec_fd: 5, rush_yd: 80, rush_fd: 8, rec: 4 }, "RB");
check("RB rec_fd = rec_yd x RB rate", near(rb.rec_fd, Math.round(50 * 0.0495 * 1000) / 1000), rb);
check("RB rush_fd = rush_yd x RB rate", near(rb.rush_fd, Math.round(80 * 0.0483 * 1000) / 1000), rb);
check("RB bonus_fd_rb = rec_fd + rush_fd", near(rb.bonus_fd_rb, Math.round((rb.rec_fd + rb.rush_fd) * 1000) / 1000), rb);
check("other stats untouched", rb.rec === 4 && rb.rec_yd === 50, rb);

const qb = fixFirstDowns({ pass_yd: 250, pass_fd: 25, rush_yd: 20, rush_fd: 2 }, "QB");
check("QB pass_fd and rush_fd use QB rates", near(qb.pass_fd, 10.35) && near(qb.rush_fd, 1.458), qb);
check("QB bonus_fd_qb includes passing first downs", near(qb.bonus_fd_qb, Math.round((qb.pass_fd + qb.rush_fd) * 1000) / 1000), qb);

const real = { rec_yd: 50, rec_fd: 3, rush_yd: 80, rush_fd: 4 };
check("real counts (not yards/10) are left alone", JSON.stringify(fixFirstDowns(real, "RB")) === JSON.stringify({ ...real, bonus_fd_rb: 7 }), fixFirstDowns(real, "RB"));
check("Sleeper's 2-decimal rounding of yards/10 is still caught", near(fixFirstDowns({ rec_yd: 33.41, rec_fd: 3.34 }, "WR").rec_fd, Math.round(33.41 * 0.0437 * 1000) / 1000), fixFirstDowns({ rec_yd: 33.41, rec_fd: 3.34 }, "WR"));
check("unknown position uses pooled rate, adds no bonus", (() => { const x = fixFirstDowns({ rec_yd: 10, rec_fd: 1 }, "FB"); return near(x.rec_fd, 0.455) && !Object.keys(x).some((k) => k.startsWith("bonus_fd")); })(), fixFirstDowns({ rec_yd: 10, rec_fd: 1 }, "FB"));
check("existing bonus_fd value is kept", fixFirstDowns({ rec_yd: 10, rec_fd: 1, bonus_fd_wr: 9 }, "WR").bonus_fd_wr === 9, null);
check("idempotent", JSON.stringify(fixFirstDowns(rb, "RB")) === JSON.stringify(rb), fixFirstDowns(rb, "RB"));
check("null stats pass through", fixFirstDowns(null, "RB") === null, null);
check("no first-down stats: no bonus key", !("bonus_fd_te" in fixFirstDowns({ rec: 3 }, "TE")), fixFirstDowns({ rec: 3 }, "TE"));
const raw = { rec_yd: 50, rec_fd: 5, rush_yd: 80, rush_fd: 8 };
check("league paying rec_fd/rush_fd: corrected RB projection scores less", scoreStats(rb, { rec_fd: 1, rush_fd: 1 }) < scoreStats(raw, { rec_fd: 1, rush_fd: 1 }), [scoreStats(rb, { rec_fd: 1, rush_fd: 1 }), scoreStats(raw, { rec_fd: 1, rush_fd: 1 })]);
check("league paying bonus_fd_rb: projection now earns it (was 0)", scoreStats(rb, { bonus_fd_rb: 0.5 }) > 0 && scoreStats(raw, { bonus_fd_rb: 0.5 }) === 0, [scoreStats(rb, { bonus_fd_rb: 0.5 })]);

const row = (pos) => [{ player_id: "1", stats: { rec_yd: 60, rec_fd: 6 }, player: { position: pos } }];
stub = (url) => new Response(JSON.stringify(row("WR")), { status: 200 });
const projUrl = rowsUrl("proj", "nfl", "2026", 3, null, "regular");
const statUrl = rowsUrl("stats", "nfl", "2026", 3, null, "regular");
const nbaUrl = rowsUrl("proj", "nba", "2026", 3, null, "regular");
const [p, s, n] = await Promise.all([rawRows(projUrl, 1), rawRows(statUrl, 1), rawRows(nbaUrl, 1)]);
check("NFL projection rows are corrected", near(p[0].stats.rec_fd, 2.622) && near(p[0].stats.bonus_fd_wr, 2.622), p[0].stats);
check("NFL stat rows (actual results) are untouched", s[0].stats.rec_fd === 6 && !("bonus_fd_wr" in s[0].stats), s[0].stats);
check("non-NFL projection rows are untouched", n[0].stats.rec_fd === 6, n[0].stats);
stub = null;

const state = await (await realFetch("https://api.sleeper.app/v1/state/nfl")).json();
const week = Math.max(1, Math.min(18, state.week || 1));
const live = await rawRows(rowsUrl("proj", "nfl", String(state.season), week, ["QB", "RB", "WR", "TE"], "regular"), 1);
const left = live.filter((r) => ["rec", "rush", "pass"].some((k) => r.stats[k + "_yd"] >= 10 && Math.abs(r.stats[k + "_fd"] - r.stats[k + "_yd"] / 10) <= 0.011));
check(`live ${state.season} week ${week}: no projection row keeps yards/10 first downs (${live.length} rows)`, live.length > 50 && left.length === 0, left.slice(0, 3));
const tot = {}; for (const r of live) for (const k of ["rec", "rush", "pass"]) { const y = r.stats[k + "_yd"], f = r.stats[k + "_fd"]; if (typeof y === "number" && typeof f === "number" && y > 0) { const t = (tot[k] ||= { y: 0, f: 0 }); t.y += y; t.f += f; } }
for (const k of ["rec", "rush", "pass"]) if (tot[k]) { const r = tot[k].f / tot[k].y; check(`live ${k} first downs per yard ${r.toFixed(4)} is a real rate, not 0.1`, r > 0.035 && r < 0.08, tot[k]); }
const { call } = await import("./local.mjs");
const hist = (await call("get_player_history", { player_id: "9221", kind: "projections", season: String(state.season) })).structuredContent;
const hw = (hist.weeks || []).filter((w) => w.stats && w.stats.rush_yd >= 10);
check(`get_player_history projections fix first downs (${hw.length} weeks)`, hw.length > 3 && hw.every((w) => Math.abs(w.stats.rush_fd - w.stats.rush_yd / 10) > 0.011 && w.stats.bonus_fd_rb > 0), hw.slice(0, 2).map((w) => w.stats));
check("rate table covers rec, rush and pass",["rec_fd", "rush_fd", "pass_fd"].every((k) => FD_PER_YD[k]), FD_PER_YD);

console.log(bad ? `first_downs: ${bad} FAILED` : "first_downs: all passed");
process.exit(bad ? 1 : 0);
