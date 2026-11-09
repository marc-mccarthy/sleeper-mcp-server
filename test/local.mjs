import w from "../src/worker.js";
const BASE = process.env.MCP_URL;
let n = 0;
async function post(body, headers = {}) {
  if (BASE) { const r = await fetch(BASE, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", "User-Agent": "Mozilla/5.0", ...headers }, body: JSON.stringify(body) }); const t = await r.text(); return { status: r.status, json: t ? JSON.parse(t) : null }; }
  const r = await w.fetch(new Request("https://x/mcp", { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) })); const t = await r.text(); return { status: r.status, json: t ? JSON.parse(t) : null };
}
export const modern = (method, params = {}, extraHdr = {}) => post({ jsonrpc: "2.0", id: ++n, method, params: { ...params, _meta: { "io.modelcontextprotocol/protocolVersion": "2026-07-28", "io.modelcontextprotocol/clientCapabilities": {}, "io.modelcontextprotocol/clientInfo": { name: "t", version: "1" } } } }, { "MCP-Protocol-Version": "2026-07-28", "Mcp-Method": method, ...(params.name ? { "Mcp-Name": params.name } : {}), ...extraHdr });
export const legacy = (method, params = {}, v = "2025-06-18") => post({ jsonrpc: "2.0", id: ++n, method, params }, method === "initialize" ? {} : { "MCP-Protocol-Version": v });
export const call = async (name, args) => { const r = await modern("tools/call", { name, arguments: args }); return r.json.result; };
export { post };
