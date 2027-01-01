// NBA leagues count only days a player was in the lineup, so check that Sleeper's weekly players_points
// equals the sum of SOME subset of our per-game league-scored points (each game scored by get_player_stats date=...)
import { call } from "./local.mjs";
const L=process.argv[2]; const weeks={1:["2026-10-20","2026-10-25"],2:["2026-10-26","2026-11-01"]};
const days=(a,b)=>{const o=[];for(let d=new Date(a+"T12:00:00Z");d<=new Date(b+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+1))o.push(d.toISOString().slice(0,10));return o;};
let n=0,ok=0,zero=0;
for (const [w,[a,b]] of Object.entries(weeks)) {
  const raw=await (await fetch(`https://api.sleeper.app/v1/league/${L}/matchups/${w}`,{headers:{"User-Agent":"Mozilla/5.0"}})).json();
  const pp={}; for (const x of raw) Object.assign(pp,x.players_points||{});
  const ids=Object.keys(pp); const games={};
  for (const d of days(a,b)) for (let i=0;i<ids.length;i+=100){const st=(await call("get_player_stats",{league_id:L,date:d,player_ids:ids.slice(i,i+100),limit:500})).structuredContent; for(const p of st.players)(games[p.id]=games[p.id]||[]).push(p.points);}
  for (const id of ids){ if(pp[id]===0){zero++;continue;} n++; const g=games[id]||[]; let hit=false; for(let m=0;m<(1<<g.length)&&!hit;m++){let s=0;for(let k=0;k<g.length;k++)if(m>>k&1)s+=g[k]; if(Math.abs(s-pp[id])<0.011)hit=true;} if(hit)ok++; else console.log("NO SUBSET",w,id,pp[id],g); }
}
console.log("nonzero players",n,"explained by per-game scoring",ok,"zero-point (never started)",zero);
if (n === 0 || ok !== n) process.exitCode = 1;
