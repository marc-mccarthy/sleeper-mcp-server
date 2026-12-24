# sleeper-mcp-server

Created: 2026-11-10 · Last updated: 2026-12-24

## Commands

```bash
pnpm install --frozen-lockfile && pip install numpy scipy
pnpm test              # the whole suite, in process, against live Sleeper data
node test/protocol.mjs # one test file; the same for any .mjs file in test/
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

- The tests call Sleeper's real API, so they need the network. With `MCP_URL` set they test the server at that
  address in place of `src/worker.js`.
- `name` in `wrangler.jsonc` is only the default for `pnpm deploy:local`. A deploy takes the Worker name from
  `WORKER_NAME` in the env file (`scripts/deploy.mjs`).
