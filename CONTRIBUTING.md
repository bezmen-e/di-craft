# Contributing to di-craft

Thanks for improving `di-craft`! Issues, bug reports, documentation fixes, and
pull requests are welcome.

## Getting started

Requirements: [mise](https://mise.jdx.dev/) and Bun (mise installs the pinned
version). Then:

```sh
mise install
bun install
bun run ci
```

The root [README](./README.md) describes the workspace, and
[TOOLING.md](./TOOLING.md) explains each mise/Biome/Fallow command and how to
run the public benchmarks.

## Development flow

- Work on a branch from `main`; keep unrelated changes separate.
- Use strict TypeScript and explicit return types on exported functions (the
  compiler runs with `isolatedDeclarations`).
- Add or update tests for behavior changes. `bun test` in `packages/di-craft`
  runs the library suite; `bun run ci` runs the complete pipeline.
- Keep public API changes documented in the relevant guide and in JSDoc where
  appropriate.
- Run formatting before opening a PR: `bun run format` (Biome).

## Commit and pull request expectations

- Write clear, focused commits.
- Describe the motivation, behavior change, and verification in the PR.
- Link an issue when one exists.
- Public-facing changes need a changeset:
  `bunx changeset` creates one under `.changeset/`; the release workflow
  consumes it.
- Update [ROADMAP.md](./ROADMAP.md) only when a roadmap item is actually
  implemented or a priority changes.

## Reporting bugs

Use the issue templates in `.github/ISSUE_TEMPLATE/`. Include a minimal
reproduction, expected vs. actual behavior, library and runtime versions, and
whether Next.js or Node adapters are involved.

## Code of Conduct

Be respectful and constructive. Harassment or personal attacks are not
tolerated. Maintainers may remove comments or contributions that violate this
expectation.
