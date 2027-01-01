import { modern } from "../test/local.mjs";
import fs from "fs";
const csv = fs.readFileSync("docs/coverage.csv", "utf8").trim().split("\n").map((l) => l.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((c) => c.replace(/,$/, "").replace(/^"|"$/g, "")));
const H = csv[0]; const rows = csv.slice(1).map((r) => Object.fromEntries(H.map((h, i) => [h, r[i]])));
const tools = (await modern("tools/list")).json.result.tools;
let md = `# Tools\n\n${tools.length} read-only tools. Every tool has \`readOnlyHint: true\`, an \`inputSchema\` with \`additionalProperties: false\`, and an \`outputSchema\` that its \`structuredContent\` always matches. Generated from the live \`tools/list\`.\n\n| Tool | What it answers | Sleeper endpoints |\n|---|---|---|\n`;
const ep = (n) => rows.filter((r) => !["excluded", "duplicate"].includes(r.status) && r.tool_name.split(/[,\s]/).includes(n)).map((r) => r.id).join(", ");
for (const t of tools) md += `| \`${t.name}\` | ${(t.description.length > 130 ? t.description.slice(0, t.description.lastIndexOf(" ", 127)) + "…" : t.description).replace(/\|/g, "/")} | ${ep(t.name)} |\n`;
md += `\n## Details\n`;
for (const t of tools) {
  md += `\n### \`${t.name}\` — ${t.title}\n\n${t.description}\n\n| Argument | Type | Required | Notes |\n|---|---|---|---|\n`;
  for (const [k, s] of Object.entries(t.inputSchema.properties)) md += `| \`${k}\` | ${s.type}${s.enum ? " (" + s.enum.join(" / ") + ")" : ""} | ${t.inputSchema.required.includes(k) ? "yes" : "no"} | ${[s.description, s.default !== undefined ? "default " + JSON.stringify(s.default) : "", s.minimum !== undefined ? `${s.minimum}–${s.maximum}` : ""].filter(Boolean).join("; ")} |\n`;
  if (!Object.keys(t.inputSchema.properties).length) md += `| (none) | | | |\n`;
  md += `\nReturns (top-level): ${Object.keys(t.outputSchema.properties).map((k) => "`" + k + "`").join(", ")}. Upstream: ${ep(t.name) || "—"}.\n`;
}
fs.writeFileSync("docs/TOOLS.md", md);
// add test ids per tool to coverage
console.log("TOOLS.md", md.length);
