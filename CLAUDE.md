# sleeper-mcp-server

Created: 2026-11-10 · Last updated: 2026-11-10

Read-only MCP server for Sleeper fantasy sports on a Cloudflare Worker (`src/worker.js`).

## Commands

```bash
pnpm install --frozen-lockfile && pip install numpy scipy
pnpm test                                             # live Sleeper data
pnpm deploy:local                                              # wrangler dev on :8787/mcp
pnpm --dir ~/repos/sleeper-mcp-server deploy:prod   # deploy; agents may run it
```

Deploy settings live in the 1Password item "Sleeper MCP Server Prod"; `app.prod.env` (committed) holds only
`op://` refs to it, resolved by `op run`. Pushing to `main` also deploys through CI with the same
`app.prod.env`.

The dev copy, Worker `sleeper-mcp-server-dev`, uses the item "Sleeper MCP Server Dev" through
`app.dev.env` (same keys as `app.prod.env`). `pnpm deploy:dev` deploys it, and so does a merge to
`develop`; a merge to `main` deploys live. A pull request only runs the tests. The GitHub
variable `DEV_MCP_URL` is the dev smoke-test address.
