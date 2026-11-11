# Contributing

1. `pnpm install --frozen-lockfile` and `pip install numpy scipy`.
2. Change `src/worker.js`. Keep every tool read-only, give it an `outputSchema`, and add it to `test/schema_check.mjs`.
3. A new Sleeper endpoint needs a row in `docs/coverage.csv` and an entry in `test/drift.py`.
4. Run `pnpm test` (local, against live Sleeper data). All tests must pass.
5. `node scripts/gen_tools.mjs` regenerates `docs/TOOLS.md`.
6. Pushing to `main` runs CI and deploys with Wrangler. CI reads the Cloudflare token, account ID, worker name and `MCP_URL` from the 1Password item "Sleeper MCP Server" through the repo secret `OP_SERVICE_ACCOUNT_TOKEN`. The nightly check reads `MCP_URL` from the repo variable of the same name.
