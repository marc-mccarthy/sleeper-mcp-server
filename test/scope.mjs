// Per-request scope: limiter caps concurrent upstream fetches per request, never across requests.
import fs from "fs";
let cur = 0, max = 0, sawStore = [], onDone = null, failPlayers = false;
globalThis.fetch = async (url) => {
	sawStore.push(scope.getStore() !== undefined);
	cur++; max = Math.max(max, cur);
	await new Promise((r) => setTimeout(r, 20));
	cur--;
	if (onDone) onDone();
	if (String(url).includes("/fail") || (failPlayers && /\/players\/[a-z]+$/.test(String(url)))) throw new TypeError("network down");
	return new Response("[]", { status: 200 });
};
const src = fs.readFileSync(new URL("../src/worker.js", import.meta.url), "utf8");
const mod = await import("data:text/javascript," + encodeURIComponent(src + "\nexport const __t = { scope, newScope, get, players, pcache };"));
const { scope, newScope, get, players, pcache } = mod.__t;
const burst = (n, tag) => Promise.all(Array.from({ length: n }, (_, i) => get(`https://api.sleeper.app/v1/${tag}${i}`, 1)));
let bad = 0;
const check = (name, ok, got) => { if (!ok) bad++; console.log(ok ? "ok " : "BAD", name, got); };

max = 0; await scope.run(newScope(), () => burst(30, "a"));
check("one request caps at 6", max === 6, max);

max = 0; await Promise.all([scope.run(newScope(), () => burst(10, "b")), scope.run(newScope(), () => burst(10, "c"))]);
check("two requests are independent (6 + 6)", max === 12, max);

max = 0; await burst(8, "d");
check("no scope means no limiter", max === 8, max);

max = 0;
await scope.run(newScope(), async () => {
	const late = [];
	let left = 3;
	// A finishing fetch releases its slot a few microtasks later; new callers arriving at each hop probe that gap.
	onDone = () => { if (left-- <= 0) return; for (let hop = 0; hop < 12; hop++) { let p = Promise.resolve(); for (let k = 0; k < hop; k++) p = p.then(() => {}); late.push(p.then(() => get(`https://api.sleeper.app/v1/late${left}-${hop}`, 1))); } };
	await burst(12, "e");
	await Promise.all(late);
	onDone = null;
});
check("callers arriving as a slot frees never exceed 6", max === 6, max);

const s = newScope();
await scope.run(s, () => Promise.allSettled(Array.from({ length: 10 }, (_, i) => get(`https://api.sleeper.app/v1/${i % 2 ? "fail" : "ok"}${i}`, 1))));
check("failed fetches release their slots", s.inflight === 0 && s.waiters.length === 0, { inflight: s.inflight, waiters: s.waiters.length });

const playerLoads = (stores) => stores.filter(Boolean).length;
sawStore = []; pcache.clear();
await scope.run(newScope(), () => Promise.all([players("nfl"), players("nfl"), players("nfl")]));
check("one request loads a sport's players once", playerLoads(sawStore) === 1, sawStore.length);

sawStore = []; pcache.clear();
await Promise.all([scope.run(newScope(), () => players("nba")), scope.run(newScope(), () => players("nba"))]);
check("two requests load independently", playerLoads(sawStore) === 2, sawStore.length);

sawStore = []; pcache.clear();
await scope.run(newScope(), () => Promise.all([players("nfl"), players("nba"), players("nfl")]));
check("different sports in one request load separately", playerLoads(sawStore) === 2, sawStore.length);

sawStore = []; pcache.clear(); pcache.set("nhl", { at: Date.now() - 13 * 3600e3, data: { stale: true } });
const fresh = await scope.run(newScope(), () => players("nhl"));
check("a stale cached sport reloads", playerLoads(sawStore) === 1 && !fresh.stale, sawStore.length);

sawStore = []; pcache.clear(); failPlayers = true;
const sf = newScope();
const failed = await scope.run(sf, () => Promise.allSettled([players("mlb"), players("mlb")]));
failPlayers = false;
const retried = await scope.run(sf, () => players("mlb")).then(() => true, () => false);
check("a failed load is shared, then cleared so a retry works", failed.every((r) => r.status === "rejected") && sf.loads.size === 0 && retried, { failed: failed.map((r) => r.status), loads: sf.loads.size, retried });

sawStore = [];
await mod.default.fetch(new Request("https://x/mcp", { method: "POST", headers: { "Content-Type": "application/json", "MCP-Protocol-Version": "2026-07-28", "Mcp-Method": "tools/call", "Mcp-Name": "get_sport_state" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "get_sport_state", arguments: {}, _meta: { "io.modelcontextprotocol/protocolVersion": "2026-07-28", "io.modelcontextprotocol/clientCapabilities": {}, "io.modelcontextprotocol/clientInfo": { name: "t", version: "1" } } } }) }));
check("the worker's fetch handler runs each request in a scope", sawStore.length > 0 && sawStore.every(Boolean), sawStore);

console.log("scope:", bad ? bad + " failed" : "all passed");
process.exit(bad ? 1 : 0);
