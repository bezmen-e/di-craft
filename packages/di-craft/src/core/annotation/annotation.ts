import {
	type Dependency,
	type DepsMap,
	type DisposeHook,
	type FactoryProvider,
	InvalidProviderError,
	provideFactory,
	type ResolveDeps,
} from "../provider";
import type { Token } from "../token";
import { tupleDepsToMap } from "./deps";
import { getInjectableMetadata, setInjectableMetadata } from "./metadata";
import type {
	InjectableClass,
	InjectableConstructor,
	InjectableOptions,
} from "./types";

type Constructable<T> = new (...args: unknown[]) => T;
/** Standard class decorator returned by `Injectable`. @inline */
type InjectableDecorator<TTarget> = (
	target: TTarget,
	context: ClassDecoratorContext,
) => void;

const ANONYMOUS_CLASS_NAME = "<anonymous>";

const assertClassDecorator = (options: {
	readonly target: InjectableClass;
	readonly context: ClassDecoratorContext;
}): void => {
	const { context, target } = options;
	const isClassDecorator =
		context.kind === "class" && typeof target === "function";

	if (!isClassDecorator) {
		throw new InvalidProviderError("@Injectable can only decorate classes");
	}
};

// Overloads keep constructor parameters aligned with explicit deps. The single
// runtime implementation is below.
export function Injectable<
	T,
	const TDeps extends readonly Dependency<unknown>[],
>(
	options: InjectableOptions<T, TDeps> & { readonly deps: TDeps },
): InjectableDecorator<InjectableConstructor<T, TDeps>>;

export function Injectable<T>(
	options: Omit<InjectableOptions<T, readonly []>, "deps">,
): InjectableDecorator<InjectableConstructor<T, readonly []>>;
/**
 * Marks a class as an injectable provider for a token.
 *
 * Dependencies are explicit and ordered by constructor parameter position. No
 * `reflect-metadata`, parameter decorators, or global container are used.
 *
 * @example
 * ```ts
 * @Injectable({ token: USER_SERVICE, deps: [LOGGER] })
 * class UserService {
 *   private readonly logger: Logger;
 *
 *   constructor(logger: Logger) {
 *     this.logger = logger;
 *   }
 * }
 * ```
 *
 * @param options - Token, constructor dependencies, lifetime, and cleanup hook.
 * @returns A standard class decorator that stores provider metadata.
 */
export function Injectable<T>(
	options: InjectableOptions<T>,
): InjectableDecorator<InjectableClass<T>> {
	return (target: InjectableClass<T>, context: ClassDecoratorContext): void => {
		assertClassDecorator({ target, context });
		setInjectableMetadata({ target, metadata: options });
	};
}

/**
 * Creates a factory provider from a class marked with `@Injectable`.
 *
 * The returned provider is a normal di-craft factory provider, so scopes,
 * optional dependencies, disposal hooks, overrides, and cycle detection behave
 * the same as with `provideFactory`.
 *
 * @param target - A class decorated with `@Injectable`.
 * @returns A factory provider that constructs the decorated class.
 * @throws {@link InvalidProviderError} When the class has no `@Injectable`
 * metadata.
 */
export function provideInjectable<T>(
	target: InjectableClass<T>,
): FactoryProvider<T, DepsMap> {
	const metadata = getInjectableMetadata(target);

	if (!metadata) {
		const className = target.name || ANONYMOUS_CLASS_NAME;

		throw new InvalidProviderError(
			`Class "${className}" is not marked as injectable. Add @Injectable({ token: TOKEN }) before calling provideInjectable().`,
		);
	}

	const { deps = [], onDispose, scope, token } = metadata;
	const depsMap = tupleDepsToMap(deps);
	const Constructor = target as unknown as Constructable<T>;

	const count = deps.length;
	const useFactory = (resolvedDeps: ResolveDeps<DepsMap>): T => {
		if (count === 0) return new Constructor();
		if (count === 1) return new Constructor(resolvedDeps[0]);
		if (count === 2) return new Constructor(resolvedDeps[0], resolvedDeps[1]);
		if (count === 3) {
			return new Constructor(resolvedDeps[0], resolvedDeps[1], resolvedDeps[2]);
		}
		const args = deps.map((_, index): unknown => resolvedDeps[String(index)]);
		return new Constructor(...args);
	};

	return provideFactory(token as Token<T>, {
		useFactory,
		...(depsMap ? { deps: depsMap } : {}),
		...(scope ? { scope } : {}),
		...(onDispose ? { onDispose: onDispose as DisposeHook<T> } : {}),
	});
}
