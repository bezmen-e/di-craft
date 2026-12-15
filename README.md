# di-craft

Monorepo for [`di-craft`](https://www.npmjs.com/package/di-craft), a small,
type-safe dependency injection library for TypeScript.

- [Documentation](https://di-craft.pages.dev)
- [Package README](./packages/di-craft/README.md)
- [Changelog](./packages/di-craft/CHANGELOG.md)
- [Development roadmap](./ROADMAP.md)
- [Tooling and maintenance roadmap](./TOOLING.md)

## Workspace

```txt
packages/di-craft/  Library source and tests
docs/               Astro Starlight site and type-checked examples
benchmarks/         Comparative DI benchmarks and recorded results
assets/             Shared repository assets
.config/mise/       Toolchain and task orchestration
```

## Development

```sh
mise install
bun install
bun run ci
bun run build:lib
bun run typecheck:lib
bun run test:lib
bun run benchmarks:quick
bun run dev:docs
```

The root Bun scripts delegate to the shared mise task graph. Library tests run
with Bun, while `typecheck:lib` covers the source, Node adapters, and tests with
strict TypeScript settings, and `typecheck:docs` type-checks the documentation
examples against the built package exports.

`bun run ci` is the same pipeline GitHub Actions runs on every pull request
and push to `main`:

- mise configuration formatting (`mise fmt --check`), Biome formatting and
  linting;
- TypeScript checks for the library, documentation examples, and benchmarks;
- library tests (`bun test`) and benchmark runner/report tests;
- coverage with Bun LCOV and line/function floors (reports kept as the
  `quality-reports` CI artifact and a job-summary excerpt);
- Fallow dead-code, duplication, architecture boundaries (`core` →
  `hydration` → adapters), and a change audit against the PR base;
- a production library build (ESM bundles, declarations, Publint, ATTW) and a
  Starlight documentation build with its link/SEO check.

Useful focused commands:

```sh
bun run test:coverage            # Bun LCOV + floors (defaults 99.8% lines, 95% functions)
mise run lint:fallow:audit       # Fallow findings introduced vs origin/main
mise run lint:fallow:architecture # layer boundary check
mise run prepare                 # hooks + mise.local.toml template
```

The repository is small enough that always running the complete pipeline is
clearer and safer than maintaining path-based skip logic.

## Dependency updates

Dependency versions are exact-pinned in workspace manifests (internal
`workspace:*` and `file:` links aside), so plain `bun update` only refreshes
transitive dependencies within their allowed ranges. A three-day cooldown
(`.npmrc` and `bunfig.toml`) protects against freshly published releases: Bun
and npm refuse to resolve versions inside that window, and `bun outdated` marks
them with `*`.

```sh
bun outdated --recursive
bun update --recursive --latest --dry-run
bun update --recursive --latest
```

report and rewrite every workspace manifest and the root, including exact pins
— cooldown permitting. The isolated benchmarks workspace has its own lockfile
and is updated separately. See [TOOLING.md](./TOOLING.md) for the layout and
task commands.

## Errors and disposal

Public errors share the `DiError` base class, including the Next.js runtime,
hydration, Node request-scope, and child-container parent errors. Container
disposal runs hooks in reverse creation order and attempts every hook even
when one fails: a single failure is rethrown as is, several are collected in
an `AggregateError`. See the [disposal concepts](./docs/src/content/docs/concepts/disposal.mdx).

## Documentation deployment

GitHub Actions deploys the generated site to the `di-craft` Cloudflare Pages
project after documentation-related changes reach `main`. The `production`
GitHub Environment is restricted to `main` and owns the deployment credentials:

- `CLOUDFLARE_API_TOKEN` as an environment secret
- `CLOUDFLARE_ACCOUNT_ID` as an environment variable

Wrangler is an exact-pinned root development dependency because deployment is a
repository-level concern. The release workflow does not deploy documentation.

## Package release

Versioning and the changelog are managed by Changesets: merge the Version
Packages pull request, then push a matching `v<version>` tag. The tag starts
the Publish workflow, which tests and builds the package in jobs without OIDC
publishing permission; a separate minimal job downloads the build artifact and
stages the release on npm through Trusted Publishing. In parallel, the GitHub
Release workflow publishes release notes extracted from the changelog.

After the workflow succeeds, review and approve the staged version on npm. No
long-lived npm token is stored in GitHub. See [TOOLING.md](./TOOLING.md) for
the full procedure.
