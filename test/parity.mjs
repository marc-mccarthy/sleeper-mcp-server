// scoring parity: our league-scored stats vs Sleeper's own starters_points, for every starter in finished weeks
import { call } from "./local.mjs";
const leagues = process.argv.slice(2);
let n=0, bad=0;
for (const L of leagues) {
  const lg=(await call("get_league",{league_id:L})).structuredContent;
  const last=lg.last_scored_leg||1;
  for (let w=Math.max(1,last-2); w<=last; w++) {
    const m=(await call("get_matchups",{league_id:L,week:w})).structuredContent;
    const ids=[...new Set(m.matchups.flatMap(x=>x.sides.flatMap(s=>s.starters.filter(p=>p.id!=="0").map(p=>p.id))))];
    const mine={};
    for (let i=0;i<ids.length;i+=100){const st=(await call("get_player_stats",{league_id:L,week:w,player_ids:ids.slice(i,i+100),limit:500})).structuredContent; for(const p of st.players) mine[p.id]=p.points;}
    for (const mm of m.matchups) for (const s of mm.sides) for (const p of s.starters) { if(p.id==="0"||p.points==null) continue; n++; const v=mine[p.id]??0; if (Math.abs(v-p.points)>0.011){bad++; if(bad<15) console.log("MISMATCH",lg.name,w,p.id,p.name,"sleeper",p.points,"ours",v);} }
  }
  console.log(lg.name, lg.sport, "checked through", n);
}
console.log("starters checked",n,"mismatches",bad);
if (n === 0 || bad > 0) process.exitCode = 1;
