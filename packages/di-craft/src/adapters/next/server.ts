/**
 * Server-side Next.js App Router adapter for RSC render-scoped containers.
 *
 * @module
 */

import type { Container } from "../../core/container";
import { createChildContainer, createContainer } from "../../core/container";
import type { Provider } from "../../core/provider";
import { NextRuntimeError } from "./errors";
import type {
	CreateNextDiOptions,
	NextDiAdapter,
	RunWithFreshRequestContainerOptions,
} from "./types";

export {
	dehydrate,
	HydrationSchemaError,
	MissingHydrationSnapshotError,
} from "../../hydration";
export { NextRuntimeError } from "./errors";
export type {
	CreateNextDiOptions,
	DehydrateOptions,
	Hydratable,
	HydrationSchema,
	HydrationSnapshot,
	NextDiAdapter,
	RequestCache,
	RunWithFreshRequestContainerOptions,
	Serializable,
	SerializablePrimitive,
} from "./types";

const assertServerRuntime = (): void => {
	if ("window" in globalThis) {
		throw new NextRuntimeError(
			"di-craft/next/server can only be used in a server runtime.",
		);
	}
};

/**
 * Creates a server adapter for Next.js App Router and React Server Components.
 *
 * The root container is created once. `getRequestContainer` creates a child
 * container through the provided React request cache, so repeated calls inside
 * one RSC render pass resolve through the same scoped dependency graph. That
 * cached render container is not disposed by this adapter; it only owns
 * request-cached instances attached to the render pass. Use
 * `runWithFreshRequestContainer` for work that needs deterministic cleanup.
 *
 * Import this helper from a server-only composition file. The adapter does not
 * import React itself; pass `cache` from `react` so React/Next owns render
 * memoization.
 *
 * The `context` passed to `runWithFreshRequestContainer` or `createRequestContainer`
 * is forwarded to `requestProviders`, so each kind of request can register a
 * different provider set. An RSC render pass carries no request metadata, so
 * the cached `getRequestContainer` always resolves without one.
 *
 * @example
 * ```ts
 * import "server-only";
 * import { cache } from "react";
 * import { createNextDi } from "di-craft/next/server";
 *
 * export const { getRequestContainer } = createNextDi({
 *   cache,
 *   providers,
 * });
 * ```
 *
 * @param options - React cache function and providers for the server adapter.
 * @returns Helpers for root, render-scoped, and explicit request containers.
 * @throws `NextRuntimeError` when called in a browser runtime.
 */
export const createNextDi = <TContext = undefined>({
	cache,
	providers = [],
	requestProviders,
}: CreateNextDiOptions<TContext>): NextDiAdapter<TContext> => {
	assertServerRuntime();

	const rootContainer = createContainer(providers);
	const createRequestContainer = (
		providers: readonly Provider[] = [],
		context?: TContext,
	): Container =>
		createChildContainer(rootContainer, [
			...(requestProviders?.(context) ?? []),
			...providers,
		]);
	// An RSC render pass carries no request metadata, so the cached render
	// container is always created without a context.
	const getRequestContainer = cache(() => createRequestContainer());

	return {
		getRootContainer: () => rootContainer,
		getRequestContainer,
		createRequestContainer,
		runWithFreshRequestContainer: async <TResult>({
			providers = [],
			context,
			run,
		}: RunWithFreshRequestContainerOptions<TResult, TContext>): Promise<
			Awaited<TResult>
		> => {
			const container = createRequestContainer(providers, context);

			try {
				return await run(container);
			} finally {
				await container.dispose();
			}
		},
		disposeRootContainer: () => rootContainer.dispose(),
	};
};
