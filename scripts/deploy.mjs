import { spawnSync } from "child_process";

const { WORKER_NAME, CUSTOM_DOMAIN } = process.env;
if (!WORKER_NAME) {
  console.error("deploy: WORKER_NAME is not set (copy .env.example to .env and fill it in)");
  process.exit(1);
}
const args = ["wrangler", "deploy", "--name", WORKER_NAME];
if (CUSTOM_DOMAIN) args.push("--domain", CUSTOM_DOMAIN);
const r = spawnSync("pnpm", ["exec", ...args], { stdio: "inherit" });
if (r.error) {
  console.error(`deploy: could not run pnpm exec wrangler: ${r.error.message}`);
  process.exit(1);
}
if (r.signal) console.error(`deploy: wrangler was killed by ${r.signal}`);
process.exit(r.status ?? 1);
