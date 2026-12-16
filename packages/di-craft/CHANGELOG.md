# Changelog

## 0.0.37

### Patch Changes

- [`269d65f`](https://github.com/bezmen-e/di-craft/commit/269d65f43d7ee2478c700e984b465aeaa16eec33) Thanks [@bezmen-e](https://github.com/bezmen-e)! - Reliability and adapter-scope clarity:
  - `container.dispose()` now attempts every `onDispose` hook even when one fails. A single failure is rethrown as is; several failures are collected in an `AggregateError` with `errors` in hook execution order.
  - Library errors now form one `DiError` hierarchy: `NextRuntimeError`, `HydrationSchemaError`, `MissingHydrationSnapshotError`, and `ContainerParentError` extend `DiError`. `createChildContainer()` rejects parents created outside di-craft instead of silently losing the parent chain.
  - **Breaking (Next.js adapter):** `runWithRequestContainer()` was renamed to `runWithFreshRequestContainer()` and its options type to `RunWithFreshRequestContainerOptions`, because the runner creates a one-off container that is always disposed. The React-cached `getRequestContainer()` is never disposed by the adapter. The Node.js adapter keeps using `runWithRequestContainer()`.

## 0.0.36

### Patch Changes

- [#24](https://github.com/bezmen-e/di-craft/pull/24) [`d5bd730`](https://github.com/bezmen-e/di-craft/commit/d5bd7300f3fe3ab970f2910433e950c98554ee31) Thanks [@bezmen-e](https://github.com/bezmen-e)! - Add the framework-agnostic `di-craft/hydration` entry point exposing `dehydrate`, `hydrate`, and the shared hydration types. The Next.js entry points re-export the same helpers, so existing imports keep working.

- [#26](https://github.com/bezmen-e/di-craft/pull/26) [`2b0e9ac`](https://github.com/bezmen-e/di-craft/commit/2b0e9acff361a4e59740363e06b5a2f69acd99e2) Thanks [@bezmen-e](https://github.com/bezmen-e)! - `runWithRequestContainer()` and `createRequestContainer()` in the Node and Next adapters accept an optional request `context` that is forwarded to `requestProviders`, so each kind of request can register a different provider set.

- [#25](https://github.com/bezmen-e/di-craft/pull/25) [`6f7ca19`](https://github.com/bezmen-e/di-craft/commit/6f7ca19f013ae7fe8e45c3e0d37459341b351695) Thanks [@bezmen-e](https://github.com/bezmen-e)! - Add `createSnapshotBus` to `di-craft/hydration`: a short-lived holder for streamed snapshots that arrive before their consumers mount, with a 30-second default TTL and lazy expiration.

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
Versions below `1.0.0` may include breaking changes in minor releases.

Entries before `0.0.34` were reconstructed from the Git history.

## [0.0.35] - 2026-11-12

### Changed

- Simplified `provideFactory` provider object construction (internal refactor,
  no API changes).
- Rewrote resolver host selection as an exhaustive switch (internal refactor,
  no API changes).
- Optimized the resolver hot path (measured by the public benchmark suite,
  median of 14 balanced rounds, Apple M5 Pro / Bun 1.4.2):
  - deep graph (10 levels) resolve: 272.9 → 181.7 ns/op (−33%);
  - wide graph (10 dependencies) resolve: 154.2 → 122.5 ns/op (−21%);
  - first resolve: 225.4 → 183.3 ns/op (−19%);
  - transient resolve: 38.7 → 32.6 ns/op (−16%);
  - wide graph (4 dependencies) resolve: 64.1 → 54.1 ns/op (−16%).

  Internals: dependency iteration without key-array allocation, inlined
  dependency recursion, lazily allocated shared resolution context, inlined
  scope-host selection, and a lazily allocated instance store. No public API
  changes.

### Added

- Comparative benchmark workspace under `benchmarks/`, adapted from the InferDI
  benchmark methodology: per-subject process isolation, balanced rounds,
  median/MAD aggregation, and reproducible JSON results.
- Performance page on the documentation site with the recorded public
  benchmark results, an interactive comparison chart generated from the raw
  result, and the measurement design.
- This changelog.

### Removed

- Empty leftover `packages/di-craft/bench/` directory.

## [0.0.34] - 2026-09-15

### Added

- Astro Starlight documentation site with type-checked examples and a
  generated API reference, deployed to Cloudflare Pages.
- Split GitHub Actions workflows for the library and the documentation site.

## [0.0.33] - 2026-09-13

### Changed

- Migrated the repository to a Bun workspace monorepo
  (`packages/di-craft` + `docs`).
- Added Fallow dead-code and duplicate analysis to the quality pipeline.
- Updated Bun to 1.4 and refreshed the toolchain.

## [0.0.29]–[0.0.32] - 2026-08-27

### Changed

- README rewrites for clearer positioning; package discoverability fixes.

## [0.0.27]–[0.0.28] - 2026-07-12

### Changed

- Package validation and release automation reworked; switched to npm Trusted
  Publishing with staged releases and no long-lived npm tokens.

## [0.0.26] - 2026-07-12

### Changed

- Documentation clarifications for AsyncLocalStorage-first Next.js runtimes
  and request-boundary edge cases.
- Docs and examples excluded from the published package.

## [0.0.25] - 2026-07-09

### Added

- Node.js adapter (`di-craft/node`): AsyncLocalStorage-backed request
  containers with `runWithRequestContainer()` and explicit disposal.

## [0.0.23]–[0.0.24] - 2026-06-29

### Added

- Documentation examples for Next.js patterns and an annotation guide.

## [0.0.21]–[0.0.22] - 2026-06-26

### Changed

- Improved package discoverability, build safety, docs, and type-checked
  examples.

## [0.0.19]–[0.0.20] - 2026-06-23

### Added

- Next.js App Router adapter (`di-craft/next/server`, `di-craft/next/client`):
  RSC render-scoped containers through React `cache`, disposable request
  containers, and typed `dehydrate`/`hydrate` state snapshots.

## [0.0.18] - 2026-06-22

### Added

- `@Injectable` class decorator and `provideInjectable()` with explicit,
  position-ordered constructor dependencies (no `reflect-metadata`).
- Public API type tests and an explicit-return-type lint rule.

## [0.0.14]–[0.0.17] - 2026-06-10

### Changed

- Dropped the CJS build; the package is ESM-only.
- README, logo, badges, and keyword updates.

## [0.0.12]–[0.0.13] - 2026-06-10

### Added

- Optional dependencies via `optional(token)`, usable in factory `deps` and
  `container.get`.
- Strict provider guards: lifetime-capture validation and leak-safe provider
  overrides.

## [0.0.11] - 2026-06-05

### Added

- Child containers with scoped resolution (`createChildContainer`).
- Cycle detection extracted into a dedicated `ResolutionContext`.

## [0.0.10] - 2026-06-03

### Added

- Core dependency container: typed tokens, value and factory providers,
  dependency resolver with cycle detection and scope caching, async disposal.

## [0.0.3]–[0.0.9] - 2026-06-02

### Added

- Initial releases; npm publishing pipeline iterations.

[Unreleased]: https://github.com/bezmen-e/di-craft/compare/v0.0.35...HEAD
[0.0.35]: https://github.com/bezmen-e/di-craft/releases/tag/v0.0.35
[0.0.34]: https://github.com/bezmen-e/di-craft/releases/tag/v0.0.34
[0.0.33]: https://github.com/bezmen-e/di-craft/releases/tag/v0.0.33
