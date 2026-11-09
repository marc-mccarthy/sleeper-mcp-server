"""Drift monitor: calls every upstream endpoint in docs/coverage.csv with a known-good sample and compares
status + top-level field names to the saved baseline. Run: python3 test/drift.py [--update]"""
import json,sys,urllib.request,concurrent.futures as cf,os
H={"User-Agent":"Mozilla/5.0"}; L="1389752965882998784"; NBA="1404691740555841536"; U="734106772264087552"; D="1389752965882998785"
S={
"E01":"https://api.sleeper.app/v1/user/BangGoBoom","E02":f"https://api.sleeper.app/v1/user/{U}/leagues/nfl/2026","E03":f"https://api.sleeper.app/v1/user/{U}/drafts/nfl/2026",
"E04":f"https://api.sleeper.app/v1/league/{L}","E05":f"https://api.sleeper.app/v1/league/{L}/rosters","E06":f"https://api.sleeper.app/v1/league/{L}/users","E07":f"https://api.sleeper.app/v1/league/{L}/matchups/1",
"E08":f"https://api.sleeper.app/v1/league/{L}/winners_bracket","E09":f"https://api.sleeper.app/v1/league/{L}/losers_bracket","E10":f"https://api.sleeper.app/v1/league/{L}/transactions/1",
"E11":f"https://api.sleeper.app/v1/league/{NBA}/traded_picks","E12":f"https://api.sleeper.app/v1/league/{L}/drafts","E13":"https://api.sleeper.app/v1/state/nfl","E14":f"https://api.sleeper.app/v1/draft/{D}",
"E15":f"https://api.sleeper.app/v1/draft/{D}/picks","E16":f"https://api.sleeper.app/v1/draft/{D}/traded_picks","E17":"https://api.sleeper.app/v1/players/lcs","E18":"https://api.sleeper.app/v1/players/nfl/trending/add?limit=3",
"E21":"https://api.sleeper.com/projections/nfl/2026/1?season_type=regular&position[]=K","E22":"https://api.sleeper.com/projections/nba/2026?season_type=regular","E23":"https://api.sleeper.com/stats/nfl/2026/1?season_type=regular&position[]=K",
"E24":"https://api.sleeper.com/stats/wnba/2026?season_type=regular","E25":"https://api.sleeper.com/stats/nfl/player/4046?season_type=regular&season=2025&grouping=week","E26":"https://api.sleeper.com/projections/nfl/player/4046?season_type=regular&season=2026&grouping=week",
"E27":"https://api.sleeper.com/schedule/nfl/regular/2026","E28":"https://api.sleeper.app/scores/nfl/date/2026-11-08","E29":"https://api.sleeper.app/scores/nfl/regular/2026/9","E30":"https://api.sleeper.app/stats/nfl/date/2026-11-08",
"E31":"https://api.sleeper.com/players/nfl/4046","E32":"https://api.sleeper.com/players/nfl/4046/news","E33":"https://api.sleeper.com/players/nfl/research/regular/2026/1","E34":"https://api.sleeper.com/teams/nfl",
"E35":"https://api.sleeper.com/state/nfl","E36":"https://api.sleeper.app/competitions/intlsoccer","E40":"https://api.sleeper.app/players/nfl/KC/depth_chart","E41":"https://api.sleeper.app/v1/stats/nfl/regular/2026/8","E42":"https://api.sleeper.app/v1/projections/nfl/regular/2026/9",
"E19":"https://sleepercdn.com/avatars/ab51af9cbff4462a739d8612664621a6","E20":"https://sleepercdn.com/avatars/thumbs/ab51af9cbff4462a739d8612664621a6","E37":"https://sleepercdn.com/content/nfl/players/4046.jpg","E38":"https://sleepercdn.com/content/nfl/players/thumb/4046.jpg","E39":"https://sleepercdn.com/images/team_logos/nfl/kc.png"}
def shape(j):
    if isinstance(j,list): return {"type":"list","keys":sorted(set().union(*[set(x) for x in j[:50] if isinstance(x,dict)])) if j else []}
    if isinstance(j,dict):
        v=list(j.values())[:1]
        if v and isinstance(v[0],dict) and all(k.isdigit() or k.isupper() for k in list(j)[:20]): return {"type":"map","keys":sorted(set().union(*[set(x) for x in list(j.values())[:200] if isinstance(x,dict)]))}
        return {"type":"dict","keys":sorted(j)}
    return {"type":type(j).__name__}
def probe(i):
    u=S[i]
    try:
        r=urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=60); b=r.read()
        if "sleepercdn" in u: return i,{"status":r.status,"type":"image","ok":len(b)>500}
        return i,{"status":r.status,**shape(json.loads(b))}
    except urllib.error.HTTPError as e: return i,{"status":e.code}
    except Exception as e: return i,{"status":"ERR "+str(e)[:60]}
base="test/drift_baseline.json"
with cf.ThreadPoolExecutor(12) as ex: now=dict(ex.map(probe,sorted(S)))
if "--update" in sys.argv or not os.path.exists(base): json.dump(now,open(base,"w"),indent=1); print("baseline written",len(now))
old=json.load(open(base)); bad=0
for i in sorted(S):
    a,b=old.get(i,{}),now[i]
    if a.get("status")!=b.get("status") or a.get("type")!=b.get("type"): bad+=1; print("DRIFT",i,"status/type",a.get("status"),a.get("type"),"->",b.get("status"),b.get("type")); continue
    lost=set(a.get("keys",[]))-set(b.get("keys",[])); 
    if lost: bad+=1; print("DRIFT",i,"fields gone:",sorted(lost))
    new=set(b.get("keys",[]))-set(a.get("keys",[]))
    if new: print("info",i,"new fields:",sorted(new)[:10])
print(f"drift: {len(S)} endpoints, {bad} breaking changes"); sys.exit(1 if bad else 0)
