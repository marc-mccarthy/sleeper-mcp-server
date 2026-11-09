const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const c=await b.newContext({userAgent:'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/130 Safari/537.36'});
const seen=new Map();const p=await c.newPage();
p.on('request',r=>{const u=r.url();if(/sleeper\.(app|com)|sleepercdn/.test(u)&&!/\.(js|css|png|svg|woff2?|jpg|webp|ico)(\?|$)/.test(u)){const k=r.method()+' '+u.split('?')[0];if(!seen.has(k))seen.set(k,{m:r.method(),u,post:(r.postData()||'').slice(0,300)});}});
const pages=['https://sleeper.com/','https://sleeper.com/leagues/1389752965882998784','https://sleeper.com/leagues/1389752965882998784/matchup','https://sleeper.com/players/nfl','https://sleeper.com/players/nfl/4046','https://sleeper.com/draft/nfl/1259974578098434048','https://sleeper.com/i/BangGoBoom','https://sleeper.com/trending','https://sleeper.com/fantasy-football-rankings','https://sleeper.com/nfl/schedule','https://sleeper.com/players/nba'];
for(const u of pages){try{await p.goto(u,{waitUntil:'networkidle',timeout:30000});await p.waitForTimeout(2500);console.log('OK',u,await p.title())}catch(e){console.log('FAIL',u,e.message.slice(0,60))}}
const out=[...seen.values()];require('fs').writeFileSync('har_requests.json',JSON.stringify(out,null,1));for(const o of out)console.log(o.m,o.u.slice(0,160),o.post?('BODY '+o.post.slice(0,160)):'');await b.close();})();
