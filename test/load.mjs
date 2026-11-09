import { call } from "./local.mjs";
const L="1389752965882998784"; const mk=[["get_free_agents",{league_id:L,limit:10}],["get_matchups",{league_id:L}],["get_projections",{league_id:L,limit:20}],["search_players",{query:"smith"}],["get_rosters",{league_id:L}],["get_scores",{}],["get_free_agents",{league_id:"1404691740555841536"}],["get_player_stats",{sport:"nba",limit:5}]];
const N=Number(process.argv[2]||64); const t0=Date.now(); let err=0; const lat=[];
await Promise.all(Array.from({length:N},async(_,i)=>{const [n,a]=mk[i%mk.length];const s=Date.now();try{const r=await call(n,a);if(r.isError){err++;console.log("ERR",n,r.content[0].text)}}catch(e){err++;console.log("THROW",n,e.message)}lat.push(Date.now()-s);}));
lat.sort((a,b)=>a-b);console.log(`load: ${N} concurrent, ${err} errors, p50 ${lat[N>>1]}ms p95 ${lat[Math.floor(N*.95)]}ms wall ${Date.now()-t0}ms`);
