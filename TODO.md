# TODO

Created: 2026-12-24 · Last updated: 2026-12-24

- Markdown outside the allowed places: `CHANGELOG.md`, `CONTRIBUTING.md` and `SECURITY.md` sit at the repo root (`git ls-files '*.md'`). `README.md:66` links two of them. Needs: the owner's choice to move them under `docs/`, fold them into `README.md`, or keep them as an exception for a public repo.
- Doc names are not kebab-case and carry no dates line: `docs/CONSTRAINTS.md` and `docs/TOOLS.md`. `scripts/gen_tools.mjs:16` writes `docs/TOOLS.md`, and `README.md:23,49` and `CONTRIBUTING.md:7` link them. Needs: the owner's OK to rename, with the generator and the links.
- Script names differ from the standard: `test:mutation` should be `test:mutate`, and there is no `lint`, `typecheck`, `format`, `format:check`, `logs:dev` or `logs:prod` script (`package.json:10-20`). Needs: the owner's OK to rename and add them.
- `wrangler.jsonc:13` sets `workers_dev: true`; the standard says the `mccorlabs.com` addresses are the only ones. Needs: the owner's OK to switch it off, since the old address stops answering.
- No `lefthook.yml` (`ls lefthook.yml` fails); the standard asks for format and lint on commit. Needs: a lint and format tool chosen first.
- The pipeline is three files (`.github/workflows/branch-flow.yml`, `ci.yml`, `nightly.yml`); the standard asks for one `ci.yml` with a `branch-flow` job and a `gate` job. Needs: the owner's choice on where the nightly check lives.
