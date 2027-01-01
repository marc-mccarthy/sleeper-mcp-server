import subprocess,sys
SRC="src/worker.js"; orig=open(SRC).read()
M=[
("ignore slot eligibility","return p.positions.some((x) => elig[i].has(x)) ? -p.pts : BIG;","return -p.pts;"),
("start benched players","const cand = pool.filter((p) => p.pts != null && !p.benched);","const cand = pool.filter((p) => p.pts != null);"),
("injured keep points","const benched = LOCK_BAD.has(inj) || avoid.includes(inj); if (benched) pts = 0;","const benched = false;"),
("trade no-op after","const after = [...before.filter((x) => !out.includes(x)), ...inn];","const after = before;"),
("waiver adds rostered","if (taken.has(id) || /^TEAM_/.test(id)) continue; const p = ctx.P[id];","if (/^TEAM_/.test(id)) continue; const p = ctx.P[id];"),
("waiver drops IR","const rosterIds = (r) => [...new Set([...(r.players || [])].filter((x) => !(r.reserve || []).includes(x) && !(r.taxi || []).includes(x)))];","const rosterIds = (r) => [...new Set([...(r.players || [])])];"),
("waiver sort asc","moves.sort((a, b) => b.gain - a.gain || a.add.localeCompare(b.add));","moves.sort((a, b) => a.gain - b.gain || a.add.localeCompare(b.add));"),
("bid uncapped","const bid = faab ? Math.min(remaining, Math.max(","const bid = faab ? (1e3 + Math.max("),
("ros horizon short","return L.sport === \"nfl\" ? Math.min(18, last) : last;","return L.sport === \"nfl\" ? Math.min(18, last) - 1 : last;"),
("preview prob inverted","prob = Math.round(1000 / (1 + Math.exp(-1.702 * margin / sd))) / 1000;","prob = Math.round(1000 / (1 + Math.exp(1.702 * margin / sd))) / 1000;"),
("protect ignored","if (d && protectIds.has(d)) continue;",""),
("gain sign","gain: Math.round((best.total - curTotal) * 100) / 100","gain: Math.round((curTotal - best.total) * 100) / 100"),
("compare best wrong","const top = (f) => { const s = [...rows].sort((a, b) => f(b) - f(a));","const top = (f) => { const s = [...rows].sort((a, b) => f(a) - f(b));"),
("verdict sign","const verdict = d > 2 && e > 2 ?","const verdict = -d > 2 && e > 2 ?"),
("prompts gone","const prompts = PROMPT_ORDER.map(","const prompts = [].map("),
]
def passes(): return all(subprocess.run(["node",t],capture_output=True,timeout=1200).returncode==0 for t in ["test/fixed_data.mjs","test/advice.mjs"])
if not passes(): sys.exit("advice mutation: the unmodified code fails its checks, so no result would mean anything")
caught=0
try:
    for name,a,b in M:
        if orig.count(a)!=1: print("SKIP(not unique)",name,orig.count(a)); continue
        open(SRC,"w").write(orig.replace(a,b))
        ok=passes()
        print("SURVIVED" if ok else "CAUGHT",name,flush=True); caught+=not ok
finally:
    open(SRC,"w").write(orig)
print(f"advice mutation: {caught}/{len(M)} caught")
if caught<len(M): sys.exit(1)
