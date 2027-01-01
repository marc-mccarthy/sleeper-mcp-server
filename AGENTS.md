# sleeper-mcp-server

Created: 2026-11-10 · Last updated: 2027-01-01

## Commands

```bash
pnpm install --frozen-lockfile && pip install numpy scipy
pnpm test              # the whole suite, in process, against live Sleeper data
node test/protocol.mjs # one test file; parity.mjs and parity_nba2.mjs also need league ids, as in test:parity
pnpm test:parity       # scoring parity against Sleeper's own numbers
pnpm test:mutate       # mutation tests (python3 test/mutate.py and test/mutate_advice.py)
pnpm test:live         # the suite against the production Worker, through op run
pnpm run docs          # regenerate docs/TOOLS.md (`pnpm docs` is pnpm's own command)
pnpm deploy:local      # wrangler dev on :8787/mcp
pnpm deploy:dev        # deploy the dev copy
pnpm deploy:prod       # deploy production
pnpm logs:dev          # tail the dev Worker's logs; logs:prod for production
```

There is no lint or typecheck script.

## Conventions

- Agents may run `pnpm deploy:prod`.

## Gotchas

- The tests call Sleeper's real API, so they need the network; `fixed_data.mjs` and `matchup_reasons.mjs` do not. With `MCP_URL` set they test the server at that
  address in place of `src/worker.js`, except `scope.mjs`, `matchup_reasons.mjs`, `fixed_data.mjs` and `first_downs.mjs`,
  which always read the local code. `sdk_client.mjs` runs only with `MCP_URL` set.
- `name` in `wrangler.jsonc` is only the default for `pnpm deploy:local`. A deploy takes the Worker name from
  `WORKER_NAME` in the env file (`scripts/deploy.mjs`).
