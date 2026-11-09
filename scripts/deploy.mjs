import { spawnSync } from "child_process";

const { WORKER_NAME, CUSTOM_DOMAIN } = process.env;
for (const k of ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ACCOUNT_ID", "WORKER_NAME"]) {
  if (!process.env[k]) {
    console.error(`deploy: ${k} is not set (copy .env.example to .env and fill it in)`);
    process.exit(1);
  }
}
const args = ["wrangler", "deploy", "--name", WORKER_NAME];
if (CUSTOM_DOMAIN) args.push("--domain", CUSTOM_DOMAIN);
const r = spawnSync("npx", args, { stdio: "inherit" });
process.exit(r.status ?? 1);
