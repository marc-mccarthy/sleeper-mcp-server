import { post, modern, legacy } from "./local.mjs";
import Ajv2020 from "ajv/dist/2020.js";
const ajv = new Ajv2020({ strict: false, allErrors: true });
let pass = 0, fail = 0; const t = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL", name, info !== undefined ? JSON.stringify(info).slice(0, 300) : ""); } };
const M = (v = "2026-07-28") => ({ "io.modelcontextprotocol/protocolVersion": v, "io.modelcontextprotocol/clientCapabilities": {} });
const BASE = process.env.MCP_URL;
const raw = async (method, hdrs = {}, body) => BASE ? fetch(BASE, { method, headers: { "User-Agent": "Mozilla/5.0", ...hdrs }, body }) : (await import("../src/worker.js")).default.fetch(new Request("https://x/mcp", { method, headers: hdrs, body }));

// --- modern 2026-07-28 ---
let r = await modern("server/discover");
t("discover 200", r.status === 200, r);
const d = r.json.result;
t("discover resultType", d.resultType === "complete", d);
t("discover versions", d.supportedVersions.includes("2026-07-28") && d.supportedVersions.includes("2025-11-25") && d.supportedVersions.includes("2025-06-18"), d.supportedVersions);
t("discover caps", d.capabilities && d.capabilities.tools, d.capabilities);
t("discover cache", Number.isInteger(d.ttlMs) && d.ttlMs >= 0 && ["public", "private"].includes(d.cacheScope), d);
t("discover serverInfo", d._meta && d._meta["io.modelcontextprotocol/serverInfo"]?.name === "sleeper", d._meta);
t("discover instructions", typeof d.instructions === "string" && d.instructions.length > 50);
r = await modern("tools/list"); const L1 = r.json.result;
t("list resultType", L1.resultType === "complete");
t("list cache", Number.isInteger(L1.ttlMs) && L1.cacheScope === "public", L1.ttlMs);
const r2 = await modern("tools/list");
t("list deterministic", JSON.stringify(r2.json.result.tools) === JSON.stringify(L1.tools));
t("list sorted", JSON.stringify(L1.tools.map((x) => x.name)) === JSON.stringify(L1.tools.map((x) => x.name).sort()));
t("tool count >= 36", L1.tools.length >= 36, L1.tools.length);
for (const tool of L1.tools) {
  t("name rule " + tool.name, /^[A-Za-z0-9_.-]{1,128}$/.test(tool.name));
  t("desc " + tool.name, tool.description && tool.description.length > 30);
  t("input schema " + tool.name, tool.inputSchema.type === "object" && tool.inputSchema.additionalProperties === false);
  t("annotations " + tool.name, tool.annotations.readOnlyHint === true && tool.annotations.destructiveHint === false);
  try { ajv.compile(tool.inputSchema); ajv.compile(tool.outputSchema); t("schemas compile " + tool.name, true); } catch (e) { t("schemas compile " + tool.name, false, e.message); }
}
r = await modern("tools/call", { name: "get_sport_state", arguments: {} });
t("call 200", r.status === 200 && r.json.result.resultType === "complete" && !r.json.result.isError, r.json);
t("call text mirrors structured", JSON.stringify(JSON.parse(r.json.result.content[0].text)) === JSON.stringify(r.json.result.structuredContent));
t("call serverInfo meta", r.json.result._meta?.["io.modelcontextprotocol/serverInfo"]?.version);
// header validation
const body = (method, params = {}, v = "2026-07-28") => JSON.stringify({ jsonrpc: "2.0", id: 7, method, params: { ...params, _meta: M(v) } });
const H = (extra) => ({ "Content-Type": "application/json", Accept: "application/json, text/event-stream", ...extra });
let x = await raw("POST", H({ "Mcp-Method": "tools/list" }), body("tools/list")); let j = await x.json();
t("missing version header -> 400/-32020", x.status === 400 && j.error.code === -32020, [x.status, j]);
x = await raw("POST", H({ "MCP-Protocol-Version": "2026-07-28", "Mcp-Method": "tools/call" }), body("tools/list")); j = await x.json();
t("method mismatch -> 400/-32020", x.status === 400 && j.error.code === -32020, [x.status, j]);
x = await raw("POST", H({ "MCP-Protocol-Version": "2026-07-28" }), body("tools/list")); j = await x.json();
t("missing Mcp-Method -> 400/-32020", x.status === 400 && j.error.code === -32020, [x.status, j]);
x = await raw("POST", H({ "MCP-Protocol-Version": "2026-07-28", "Mcp-Method": "tools/call", "Mcp-Name": "get_user" }), body("tools/call", { name: "get_sport_state", arguments: {} })); j = await x.json();
t("name mismatch -> 400/-32020", x.status === 400 && j.error.code === -32020, [x.status, j]);
x = await raw("POST", H({ "MCP-Protocol-Version": "2026-07-28", "Mcp-Method": "tools/call" }), body("tools/call", { name: "get_sport_state", arguments: {} })); j = await x.json();
t("missing Mcp-Name -> 400/-32020", x.status === 400 && j.error.code === -32020, [x.status, j]);
x = await raw("POST", H({ "MCP-Protocol-Version": "2026-07-28", "Mcp-Method": "tools/call", "Mcp-Name": "=?base64?" + btoa("get_sport_state") + "?=" }), body("tools/call", { name: "get_sport_state", arguments: {} })); j = await x.json();
t("base64 Mcp-Name accepted", x.status === 200 && j.result.resultType === "complete", [x.status, j]);
x = await raw("POST", H({ "MCP-Protocol-Version": "2025-06-18", "Mcp-Method": "tools/list" }), body("tools/list")); j = await x.json();
t("header/body version mismatch -> 400/-32020", x.status === 400 && j.error.code === -32020, [x.status, j]);
x = await raw("POST", H({ "MCP-Protocol-Version": "1900-01-01", "Mcp-Method": "tools/list" }), body("tools/list", {}, "1900-01-01")); j = await x.json();
t("unsupported version -> 400/-32022 + data", x.status === 400 && j.error.code === -32022 && j.error.message === "Unsupported protocol version" && j.error.data.supported.includes("2026-07-28") && j.error.data.requested === "1900-01-01", [x.status, j]);
x = await raw("POST", H({ "MCP-Protocol-Version": "2026-07-28", "Mcp-Method": "resources/list" }), body("resources/list")); j = await x.json();
t("unadvertised method -> 404/-32601", x.status === 404 && j.error.code === -32601, [x.status, j]);
x = await raw("POST", H({ "MCP-Protocol-Version": "2026-07-28", "Mcp-Method": "ping" }), body("ping")); j = await x.json();
t("ping removed in modern -> 404/-32601", x.status === 404 && j.error.code === -32601, [x.status, j]);
r = await modern("tools/call", { name: "nope", arguments: {} });
t("unknown tool -> -32602", r.json.error && r.json.error.code === -32602, r.json);
r = await modern("tools/call", { name: "get_league", arguments: { league_id: "abc" } });
t("bad args -> isError", r.json.result.isError === true && /format|numeric/.test(r.json.result.content[0].text), r.json);
r = await modern("tools/call", { name: "get_league", arguments: { foo: 1, league_id: "1389752965882998784" } });
t("unknown arg -> isError", r.json.result.isError === true, r.json);
r = await modern("tools/call", { name: "get_user", arguments: { username: "zz_no_such_user_zz_123" } });
t("not found -> isError w/ message", r.json.result.isError === true && /not found/.test(r.json.result.content[0].text), r.json);
r = await modern("tools/call", { name: "get_league", arguments: { league_id: "999999999999999999" } });
t("missing league -> isError", r.json.result.isError === true, r.json);
x = await raw("POST", H({ "MCP-Protocol-Version": "2026-07-28", "Mcp-Method": "tools/list", "Mcp-Session-Id": "abc", "Last-Event-ID": "5" }), body("tools/list")); 
t("session id ignored, not echoed", x.status === 200 && !x.headers.get("mcp-session-id"));
// --- transport ---
x = await raw("GET", { Accept: "text/event-stream" }); t("GET -> 405 stateless", x.status === 405 && /stateless/.test(await x.text()), x.status);
x = await raw("DELETE", {}); t("DELETE -> 405", x.status === 405, x.status);
x = await raw("POST", H({}), "{not json"); j = await x.json(); t("parse error -> 400/-32700", x.status === 400 && j.error.code === -32700, j);
x = await raw("POST", H({ Origin: "http://evil.example" }), body("tools/list")); t("bad Origin -> 403", x.status === 403, x.status);
x = await raw("POST", H({ Origin: "https://claude.ai", "MCP-Protocol-Version": "2026-07-28", "Mcp-Method": "tools/list" }), body("tools/list")); t("https Origin ok", x.status === 200, x.status);
x = await raw("OPTIONS", { Origin: "https://claude.ai", "Access-Control-Request-Method": "POST" }); t("CORS preflight", x.status === 204 && x.headers.get("access-control-allow-headers").includes("Mcp-Method"), x.status);
// --- legacy ---
for (const v of ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"]) {
  r = await legacy("initialize", { protocolVersion: v, capabilities: {}, clientInfo: { name: "t", version: "1" } });
  t("legacy init " + v, r.json.result.protocolVersion === v && r.json.result.capabilities.tools && r.json.result.serverInfo.name === "sleeper", r.json);
  t("legacy no resultType " + v, r.json.result.resultType === undefined);
}
r = await legacy("initialize", { protocolVersion: "2099-01-01", capabilities: {}, clientInfo: { name: "t", version: "1" } });
t("legacy unknown version -> newest legacy", r.json.result.protocolVersion === "2025-11-25", r.json);
x = await raw("POST", H({}), JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })); t("notification -> 202", x.status === 202, x.status);
r = await legacy("tools/list"); t("legacy tools/list", r.json.result.tools.length >= 36 && r.json.result.ttlMs === undefined, r.json.result.ttlMs);
r = await legacy("ping"); t("legacy ping", r.json.result && Object.keys(r.json.result).length === 0, r.json);
r = await legacy("resources/list"); t("legacy resources/list empty", Array.isArray(r.json.result.resources), r.json);
r = await legacy("tools/call", { name: "get_sport_state", arguments: { sport: "nba" } }); t("legacy call", r.json.result.structuredContent.sport === "nba" && r.json.result.resultType === undefined, r.json);
x = await raw("POST", H({}), JSON.stringify([{ jsonrpc: "2.0", id: 1, method: "ping" }, { jsonrpc: "2.0", id: 2, method: "tools/list" }])); j = await x.json(); t("legacy batch", Array.isArray(j) && j.length === 2, j);
x = await raw("POST", H({ "MCP-Protocol-Version": "1999-01-01" }), JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" })); j = await x.json(); t("legacy bad version header -> 400/-32022", x.status === 400 && j.error.code === -32022, j);
console.log(`protocol: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
