import {
	InvalidProviderError,
	isOptionalDependency,
	isValueProvider,
} from "../provider";
import type { Dependency } from "../provider/types";
import type { Registry } from "../registry";
import { type Scope, Scopes } from "../scope";
import { createStore, type Store } from "../store";
import type { Token } from "../token";
import { ResolutionContext } from "./context";
import { InvalidDependencyError, MissingProviderError } from "./errors";
import type { Resolver } from "./types";

// Lifetime ordering: longer-lived scopes rank lower. A provider may only depend
// on dependencies that live at least as long as itself.
const lifetimeRank = (scope: Scope | undefined): number =>
	scope === Scopes.Scoped ? 1 : scope === Scopes.Transient ? 2 : 0;

// Version identity of a resolver's provider generation. Invalidation and
// disposal replace it with a fresh object, so any memo that captured the old
// identity stops matching without being touched during invalidation.
type Version = { generation: number };

// Direct-resolve memo attached to a token object. It is bound to the resolver
// that produced the instance, to that resolver's current version identity, and
// to the version identities of its ancestors (a child can resolve a singleton
// registered in an ancestor, so ancestor invalidation must invalidate the
// child's memo too).
const HIT = Symbol("di-craft.hit");

type Memo = {
	readonly resolver: ResolverClass;
	/** Identity tokens of the ancestor chain's versions, root excluded. */
	readonly ancestors: readonly (readonly [ResolverClass, Version])[];
	readonly root: Version;
	readonly store: Store;
	readonly value: unknown;
};

type TokenExt = Token<unknown> & {
	[HIT]?: Memo | undefined;
};

class ResolverClass implements Resolver {
	readonly registry: Registry;
	readonly ownStore: Store = createStore();
	readonly parent: ResolverClass | undefined;
	// Reused across top-level resolutions; enter/exit keep its path balanced.
	// Allocated lazily so containers that never resolve pay nothing.
	private sharedContext: ResolutionContext | undefined;
	version: Version = { generation: 0 };
	// Store that received the cached instance during the current top-level
	// `resolve`; consumed immediately to build its memo.
	private lastStore: Store | undefined;

	constructor(registry: Registry, parent?: Resolver) {
		this.registry = registry;
		this.parent = parent instanceof ResolverClass ? parent : undefined;
	}

	resolve<T>(token: Token<T>): T {
		const memo = (token as TokenExt)[HIT];

		if (
			memo !== undefined &&
			memo.resolver === this &&
			memo.root === this.version &&
			(memo.store === this.ownStore ||
				memo.ancestors.length === 0 ||
				ancestorsCurrent(memo.ancestors)) &&
			memo.store.get(token) !== undefined
		) {
			return memo.value as T;
		}

		this.lastStore = undefined;
		const value = this.resolveToken(token, undefined);
		const store = this.lastStore;

		if (store !== undefined) {
			const ancestors: (readonly [ResolverClass, Version])[] = [];
			let parent = this.parent;

			while (parent !== undefined) {
				ancestors.push([parent, parent.version]);
				parent = parent.parent;
			}

			(token as TokenExt)[HIT] = {
				resolver: this,
				ancestors,
				root: this.version,
				store,
				value,
			};
		}

		this.lastStore = undefined;
		return value;
	}

	resolveOptional<T>(token: Token<T>): T | undefined {
		return this.lookupOptional(token, undefined);
	}

	invalidate(token: Token<unknown>): void {
		bump(this);
		this.ownStore.delete(token);
	}

	// A new registration can shadow an inherited provider even when no local
	// entry existed before; bump the generation so child memos are discarded.
	noteRegistration(): void {
		bump(this);
	}

	// True if a locally-cached instance has an onDispose hook.
	hasDisposableInstance(token: Token<unknown>): boolean {
		return this.ownStore.get(token)?.onDispose !== undefined;
	}

	dispose(): Promise<void> {
		bump(this);
		return this.ownStore.dispose();
	}

	// context is threaded through the build and allocated once per resolver.
	// consumerScope/consumerName describe the provider depending on this token, if any.
	resolveToken<T>(
		token: Token<T>,
		context: ResolutionContext | undefined,
		consumerScope?: Scope,
		consumerName?: string,
	): T {
		// Single walk up the parent chain, fetching the provider directly.
		let owner: ResolverClass = this;
		let provider = this.registry.get(token);

		while (provider === undefined && owner.parent !== undefined) {
			owner = owner.parent;
			provider = owner.registry.get(token);
		}

		if (provider === undefined) {
			throw new MissingProviderError(token.name);
		}

		// Values outlive every scope, so they are always a safe dependency.
		if (isValueProvider(provider)) {
			return provider.useValue as T;
		}

		// Otherwise it is a factory provider (the only remaining variant).
		// Reject capturing a shorter-lived dependency into a longer-lived consumer.
		const scope = provider.scope;

		if (
			consumerScope !== undefined &&
			lifetimeRank(scope) > lifetimeRank(consumerScope)
		) {
			throw new InvalidProviderError(
				`"${consumerName}" (${consumerScope}) cannot depend on "${token.name}" (${scope ?? Scopes.Singleton}): a longer-lived provider would capture a shorter-lived one. Widen the dependency's scope or narrow the consumer's.`,
			);
		}

		// Scope decides the host: singleton on owner, scoped on this, transient nowhere.
		const host =
			scope === Scopes.Scoped
				? this
				: scope === Scopes.Transient
					? undefined
					: owner;

		if (host !== undefined) {
			const cached = host.ownStore.get(token);

			if (cached !== undefined) {
				if (context === undefined) {
					this.lastStore = host.ownStore;
				}

				return cached.value as T;
			}
		}

		// Dependencies resolve from the host: scoped sees this container,
		// singleton sees owner, transient sees the requesting container.
		const hostResolver = host ?? this;
		const providerDeps = provider.deps;

		// Leaf provider: nothing can observe a cycle through it, so it skips the
		// shared resolution context entirely (no path entry and no deps object).
		if (providerDeps === undefined) {
			const leaf = provider.useFactory({}) as T;

			if (host !== undefined) {
				host.ownStore.set(
					token,
					provider.onDispose
						? { value: leaf, onDispose: provider.onDispose }
						: { value: leaf },
				);

				if (context === undefined) {
					this.lastStore = host.ownStore;
				}
			}

			return leaf;
		}

		let ctx = context;

		if (ctx === undefined) {
			ctx = this.sharedContext;

			if (ctx === undefined) {
				ctx = new ResolutionContext();
				this.sharedContext = ctx;
			}
		}

		ctx.enter(token);

		try {
			const deps = resolveDeps(
				hostResolver,
				providerDeps,
				ctx,
				scope,
				token.name,
			);
			const value = provider.useFactory(deps) as T;

			if (host !== undefined) {
				host.ownStore.set(
					token,
					provider.onDispose
						? { value, onDispose: provider.onDispose }
						: { value },
				);

				if (context === undefined) {
					this.lastStore = host.ownStore;
				}
			}

			return value;
		} finally {
			ctx.exit();
		}
	}

	// Absent provider -> undefined; a present one resolves normally (its errors surface).
	lookupOptional<T>(
		token: Token<T>,
		context: ResolutionContext | undefined,
		consumerScope?: Scope,
		consumerName?: string,
	): T | undefined {
		let owner: ResolverClass | undefined = this;

		while (owner) {
			if (owner.registry.has(token)) {
				return owner.resolveToken(token, context, consumerScope, consumerName);
			}

			owner = owner.parent;
		}

		return undefined;
	}
}

const bump = (resolver: ResolverClass): void => {
	resolver.version = { generation: resolver.version.generation + 1 };
};

// Iterate deps without allocating a key array; providers are literals, so
// for-in only sees their own enumerable keys.
const resolveDeps = (
	resolver: ResolverClass,
	providerDeps: Record<string, Dependency<unknown>>,
	ctx: ResolutionContext,
	scope: Scope | undefined,
	name: string,
): Record<string, unknown> => {
	const deps: Record<string, unknown> = {};

	for (const key in providerDeps) {
		const dependency = providerDeps[key];

		if (dependency === undefined) {
			throw new InvalidDependencyError(key);
		}

		deps[key] = isOptionalDependency(dependency)
			? resolver.lookupOptional(dependency.token, ctx, scope, name)
			: resolver.resolveToken(dependency, ctx, scope, name);
	}

	return deps;
};

const ancestorsCurrent = (
	ancestors: readonly (readonly [ResolverClass, Version])[],
): boolean => {
	for (let index: number = ancestors.length - 1; index >= 0; index -= 1) {
		const entry = ancestors[index] as readonly [ResolverClass, Version];
		if (entry[0].version !== entry[1]) return false;
	}
	return true;
};

export const createResolver = (
	registry: Registry,
	parent?: Resolver,
): Resolver => new ResolverClass(registry, parent);
