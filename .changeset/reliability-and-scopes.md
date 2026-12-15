---
"di-craft": patch
---

Reliability and adapter-scope clarity:

- `container.dispose()` now attempts every `onDispose` hook even when one fails. A single failure is rethrown as is; several failures are collected in an `AggregateError` with `errors` in hook execution order.
- Library errors now form one `DiError` hierarchy: `NextRuntimeError`, `HydrationSchemaError`, `MissingHydrationSnapshotError`, and `ContainerParentError` extend `DiError`. `createChildContainer()` rejects parents created outside di-craft instead of silently losing the parent chain.
- **Breaking (Next.js adapter):** `runWithRequestContainer()` was renamed to `runWithFreshRequestContainer()` and its options type to `RunWithFreshRequestContainerOptions`, because the runner creates a one-off container that is always disposed. The React-cached `getRequestContainer()` is never disposed by the adapter. The Node.js adapter keeps using `runWithRequestContainer()`.
