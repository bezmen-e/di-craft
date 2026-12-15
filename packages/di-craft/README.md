<h1 align="center">di-craft</h1>

<p align="center">Type-safe dependency injection for TypeScript, with zero runtime magic.</p>

```sh
npm install di-craft
```

```ts
import { createContainer, createToken, provideValue } from "di-craft";

const PORT = createToken<number>("PORT");
const container = createContainer([provideValue(PORT, 3000)]);

container.get(PORT); // number
```

## Entry points

| Import                 | Use it for                                                                                 |
| ---------------------- | ------------------------------------------------------------------------------------------ |
| `di-craft`             | Tokens, providers, containers, scopes, annotations, and core errors                        |
| `di-craft/hydration`   | Framework-agnostic `dehydrate`/`hydrate`, snapshot types, and `createSnapshotBus`          |
| `di-craft/node`        | Async request scopes backed by `AsyncLocalStorage`                                         |
| `di-craft/next/server` | Server-side Next.js App Router adapter: RSC render scopes, fresh request scopes, hydration |
| `di-craft/next/client` | Client-boundary `hydrate` and the shared hydration types                                   |

## Errors and disposal

Every error thrown by the library extends `DiError`, so a single `catch`
block can cover tokens, containers, hydration, and both adapters:

- `MissingProviderError`, `DuplicateProviderError`, `CircularDependencyError`,
  `InvalidDependencyError`, `InvalidProviderError` for registration and
  resolution;
- `ContainerParentError` when `createChildContainer()` receives a parent that
  was not created by `di-craft`;
- `HydrationSchemaError` and `MissingHydrationSnapshotError` for hydration
  contracts;
- `NextRuntimeError` and `NodeRequestScopeError` for adapter runtime
  boundaries.

`container.dispose()` runs `onDispose` hooks in reverse creation order and
attempts every hook even when one fails. A single failure is rethrown as is;
several failures are collected in an `AggregateError` whose `errors` stay in
hook order. Disposal is idempotent. Disposed containers are not re-armed:
cached instances are cleared, but providers stay registered, so treat a
disposed scope as closed rather than as a reusable container.

## Next.js request scopes

`createNextDi({ cache, providers }).getRequestContainer()` is memoized once per
RSC render pass by React's `cache` and is not disposed by the adapter.
`runWithFreshRequestContainer()` creates a one-off child container for Route
Handlers, Server Actions, or tests, and disposes it in a `finally` block.

Read the [documentation](https://di-craft.pages.dev) or browse the
[generated API reference](https://di-craft.pages.dev/api/di-craft/readme).

[MIT](./LICENSE)
