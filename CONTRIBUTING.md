# Contributing

1. `pnpm install --frozen-lockfile` and `pip install numpy scipy`.
2. Change `src/worker.js`. Keep every tool read-only, give it an `outputSchema`, and add it to `test/schema_check.mjs`.
3. A new Sleeper endpoint needs a row in `docs/coverage.csv` and an entry in `test/drift.py`.
4. Run `pnpm test` (local, against live Sleeper data). All tests must pass.
5. `node scripts/gen_tools.mjs` regenerates `docs/TOOLS.md`.
6. Open the pull request against `develop`, not `main`. It runs the tests. A merge to `develop` deploys the dev copy and a merge to `main` deploys production, with Wrangler. The production deploy runs with `op run --env-file=app.prod.env`, reading the Cloudflare token, account ID and worker name from the 1Password item "Sleeper MCP Server Prod" through the repo secret `OP_SERVICE_ACCOUNT_TOKEN`. The smoke test after a production deploy and the nightly check read the repo variable `MCP_URL`; the smoke test after a dev deploy reads `DEV_MCP_URL`.
