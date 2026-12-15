# sleeper-mcp-server

Created: 2026-11-10 · Last updated: 2026-11-10

Read-only MCP server for Sleeper fantasy sports on a Cloudflare Worker (`src/worker.js`).

## Commands

```bash
pnpm install --frozen-lockfile && pip install numpy scipy
pnpm test                                             # live Sleeper data
pnpm dev                                              # wrangler dev on :8787/mcp
pnpm --dir ~/repos/sleeper-mcp-server worker:deploy   # deploy; agents may run it
```

Deploy settings live in the 1Password item "Sleeper MCP Server"; `app.env` (committed) holds only
`op://` refs to it, resolved by `op run`. Pushing to `main` also deploys through CI with the same
`app.env`.

The dev copy, Worker `sleeper-mcp-server-dev`, uses the item "Sleeper MCP Server Dev" through
`app.dev.env` (same keys as `app.env`). `pnpm worker:deploy:dev` deploys it, and so does a push to
`develop`. Feature PRs target `develop`; `develop` merges to `main` for the live server. The GitHub
variable `DEV_MCP_URL` is the dev smoke-test address.
