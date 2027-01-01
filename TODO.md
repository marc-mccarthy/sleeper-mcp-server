# TODO

Created: 2026-12-24 · Last updated: 2027-01-01

- Markdown outside the allowed places: `CHANGELOG.md`, `CONTRIBUTING.md` and `SECURITY.md` sit at the repo root (`git ls-files '*.md'`). `README.md:65` links two of them. Needs: the owner's choice to move them under `docs/`, fold them into `README.md`, or keep them as an exception for a public repo.
- Doc names are not kebab-case and carry no dates line: `docs/CONSTRAINTS.md` and `docs/TOOLS.md`. `scripts/gen_tools.mjs:16` writes `docs/TOOLS.md`, and `README.md:22,48` and `CONTRIBUTING.md:7` link them. Needs: the owner's OK to rename, with the generator and the links.
- `wrangler.jsonc:13` sets `workers_dev: true` and the file has no `preview_urls: false`; the standard says the `mccorlabs.com` addresses are the only ones. Needs: the owner's OK to switch both off, since the old `workers.dev` address stops answering for anyone who still uses it.
- No `lint`, `format`, `format:check` or `typecheck` script, and so no `lefthook.yml`: a hook file would have nothing to run (`package.json` scripts). The code is plain JavaScript with no lint or format tool. Proof: `pnpx @biomejs/biome@2.6.12 lint src test scripts` reports 5 errors and 72 warnings, and `biome format` would rewrite all 19 files, including `src/worker.js`, which `test/mutate.py` edits by matching text. Needs: the owner's OK to add Biome and lefthook as dev dependencies, and a choice between reformatting every file in one commit or linting only.
- No ruleset makes `gate` the required check on `develop` or limits `main` to pull requests from `develop`. Proof: `gh api repos/marc-mccarthy/sleeper-mcp-server/rulesets` returns `[]`. Needs: nothing from the owner; `pnpm gate` sets them once this repo has the shared gate files (`/bring-in-line`).
