import subprocess,shutil,sys
SRC="src/worker.js"; orig=open(SRC).read()
ONLY=None
M=[
("score sign","pts += v * ss[k]","pts += v * Math.abs(ss[k])"),
("no per-game sum","if (list.length === 1) return list[0].stats;","return list[list.length-1].stats;"),
("points last game only","for (const r of list) { const v = ss ?","for (const r of list.slice(-1)) { const v = ss ?"),
("FA rostered leak","if (taken.has(p.player_id)) continue;","if (false) continue;"),
("FA sort asc","out.sort((a, b) => pj(b) - pj(a)","out.sort((a, b) => pj(a) - pj(b)"),
("FA injured leak","if (!include_injured && (BAD_STATUS","if (false && (BAD_STATUS"),
("week off by one","week: week || Math.max(1, st.leg || st.week || 1)","week: week || Math.max(1, (st.leg || st.week || 1) - 1)"),
("header check off","if (hm !== method) throw","if (false) throw"),
("name check off","if (hn !== want) throw","if (false) throw"),
("no resultType","result: modern ? { resultType: \"complete\", ...result","result: modern ? { ...result"),
("no ttl on list","{ tools: toolDefs(true), ttlMs: 3600000, cacheScope: \"public\" }","{ tools: toolDefs(true) }"),
("unsorted tools","const TOOL_ORDER = Object.keys(tools).sort();","const TOOL_ORDER = Object.keys(tools);"),
("version check off","if (!SUPPORTED.includes(metaV)) throw new RpcError(-32022","if (false) throw new RpcError(-32022"),
("private leak","function publicUser(u) { return {","function publicUser(u) { return { ...u,"),
("tx filter off","(!type || t.type === type)","(true)"),
("standings asc","b.wins - a.wins || b.points_for - a.points_for","a.wins - b.wins || b.points_for - a.points_for"),
("exact first off","exact(a) - exact(b) || ","0 || "),
("bye calc off","bye = [...allTeams].filter((t) => !playing.has(t)).sort();","bye = [];"),
("slot shift","row.starters = row.starters.map((p, i) => ({ slot: slots[i] || null","row.starters = row.starters.map((p, i) => ({ slot: slots[i+1] || null"),
("origin off","if (!originOk(request.headers.get(\"origin\")))","if (false)"),
("GET allowed","if (request.method === \"GET\" || request.method === \"DELETE\")","if (request.method === \"DELETE\")"),
("trend FA flag","free_agent: !own.has(x.player_id)","free_agent: true"),
("legacy init version","protocolVersion: LEGACY.includes(want) ? want : LEGACY[0]","protocolVersion: LEGACY[0]"),
("arg validation off","const bad = validate(t, args);","const bad = null;"),
("TEAM rows leak","if (!POSU && /^TEAM_/.test(id)) continue;",""),
("history total","Math.round(weeks.reduce((x, w) => x + (w.points || 0), 0) * 100) / 100","weeks.length"),
]
caught=0
for name,a,b in M:
    if orig.count(a)!=1: print("SKIP(not unique)",name,orig.count(a)); continue
    open(SRC,"w").write(orig.replace(a,b)); shutil.copy(SRC,"src/worker.js")
    ok=True
    for t in ["test/protocol.mjs","test/invariants.mjs"]:
        if subprocess.run(["node",t],capture_output=True,timeout=400).returncode!=0: ok=False;break
    if ok:
        r=subprocess.run(["node","test/parity.mjs","1389752965882998784"],capture_output=True,text=True,timeout=400)
        if "mismatches 0" not in r.stdout: ok=False
    if ok:
        r=subprocess.run(["node","test/parity_nba2.mjs","1404691740555841536"],capture_output=True,text=True,timeout=400)
        if "explained by per-game scoring 308" not in r.stdout: ok=False
    print("CAUGHT" if not ok else "SURVIVED",name); caught+= (not ok)
open(SRC,"w").write(orig); shutil.copy(SRC,"src/worker.js")
print(f"mutation: {caught}/{len(M)} caught")
