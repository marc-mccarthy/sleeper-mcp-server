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

Deploy settings come from `.env` (copy `.env.example`; values in the 1Password item "Sleeper MCP
Server"). Pushing to `main` also deploys through CI with the same script.
