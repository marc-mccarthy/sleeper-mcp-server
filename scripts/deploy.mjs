import { spawnSync } from "child_process";

const env = process.env;
const KEYS = ["CLOUDFLARE_ACCOUNT_ID", "CLOUDFLARE_API_TOKEN", "WORKER_NAME", "CUSTOM_DOMAIN"];
if (KEYS.some((k) => env[k]?.startsWith("op://"))) {
  console.error("deploy: unresolved op:// reference; run through `op run` (pnpm worker:deploy or pnpm worker:deploy:dev)");
  process.exit(1);
}
if (!env.WORKER_NAME) {
  console.error('deploy: WORKER_NAME is empty; run through `op run` (pnpm worker:deploy or pnpm worker:deploy:dev) and check the 1Password item "Sleeper MCP Server" or "Sleeper MCP Server Dev"');
  process.exit(1);
}
const args = ["wrangler", "deploy", "--name", env.WORKER_NAME];
if (env.CUSTOM_DOMAIN) args.push("--domain", env.CUSTOM_DOMAIN);
const r = spawnSync("pnpm", ["exec", ...args], { stdio: "inherit" });
if (r.error) {
  console.error(`deploy: could not run pnpm exec wrangler: ${r.error.message}`);
  process.exit(1);
}
if (r.signal) console.error(`deploy: wrangler was killed by ${r.signal}`);
process.exit(r.status ?? 1);
