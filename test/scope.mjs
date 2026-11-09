// Per-request scope: limiter caps concurrent upstream fetches per request, never across requests.
import fs from "fs";
let cur = 0, max = 0;
globalThis.fetch = async () => { cur++; max = Math.max(max, cur); await new Promise((r) => setTimeout(r, 20)); cur--; return new Response("[]", { status: 200 }); };
const src = fs.readFileSync(new URL("../src/worker.js", import.meta.url), "utf8");
const { scope, newScope, get } = (await import("data:text/javascript," + encodeURIComponent(src + "\nexport const __t = { scope, newScope, get };"))).__t;
const burst = (n, tag) => Promise.all(Array.from({ length: n }, (_, i) => get(`https://api.sleeper.app/v1/${tag}${i}`, 1)));
let bad = 0;
const check = (name, ok, got) => { if (!ok) bad++; console.log(ok ? "ok " : "BAD", name, got); };

max = 0; await scope.run(newScope(), () => burst(30, "a"));
check("one request caps at 6", max === 6, max);

max = 0; await Promise.all([scope.run(newScope(), () => burst(10, "b")), scope.run(newScope(), () => burst(10, "c"))]);
check("two requests are independent (6 + 6)", max === 12, max);

max = 0; await burst(8, "d");
check("no scope means no limiter", max === 8, max);

console.log("scope:", bad ? bad + " failed" : "all passed");
process.exit(bad ? 1 : 0);
