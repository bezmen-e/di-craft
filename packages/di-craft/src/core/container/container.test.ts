import { describe, expect, test } from "bun:test";

import {
	InvalidProviderError,
	optional,
	provideFactory,
	provideValue,
} from "../provider";
import { DuplicateProviderError } from "../registry";
import { CircularDependencyError, MissingProviderError } from "../resolver";
import { createToken } from "../token";
import { createChildContainer, createContainer } from ".";
import { ContainerParentError } from "./errors";

describe("container", () => {
	test("creates container with initial providers", () => {
		const TOKEN = createToken<string>("TOKEN");

		const container = createContainer([provideValue(TOKEN, "value")]);

		expect(container.get(TOKEN)).toBe("value");
	});

	test("registers provider after creation", () => {
		const TOKEN = createToken<string>("TOKEN");

		const container = createContainer();

		expect(container.has(TOKEN)).toBe(false);

		container.register(provideValue(TOKEN, "value"));

		expect(container.has(TOKEN)).toBe(true);
		expect(container.get(TOKEN)).toBe("value");
	});

	test("resolves factory provider with deps", () => {
		const COUNTER = createToken<{ value: number }>("counter");
		const MULTIPLIER = createToken<{ value: number }>("multiplier");

		const container = createContainer([
			provideValue(COUNTER, { value: 2 }),

			provideFactory(MULTIPLIER, {
				deps: {
					counter: COUNTER,
				},
				useFactory: ({ counter }) => ({
					value: counter.value * 2,
				}),
			}),
		]);

		expect(container.get(MULTIPLIER)).toEqual({
			value: 4,
		});
	});

	test("throws MissingProviderError for missing provider", () => {
		const TOKEN = createToken<string>("TOKEN");

		const container = createContainer();

		expect(() => container.get(TOKEN)).toThrow(MissingProviderError);

		expect(() => container.get(TOKEN)).toThrow(
			'Provider for token "TOKEN" is not registered',
		);
	});

	test("throws DuplicateProviderError on duplicate registration", () => {
		const TOKEN = createToken<string>("TOKEN");

		const container = createContainer([provideValue(TOKEN, "first")]);

		expect(() => {
			container.register(provideValue(TOKEN, "second"));
		}).toThrow(DuplicateProviderError);

		expect(() => {
			container.register(provideValue(TOKEN, "second"));
		}).toThrow('Provider for token "TOKEN" is already registered');
	});

	test("overrides an existing provider with override option", () => {
		const TOKEN = createToken<string>("TOKEN");

		const container = createContainer([provideValue(TOKEN, "first")]);

		container.register(provideValue(TOKEN, "second"), { allowOverride: true });

		expect(container.get(TOKEN)).toBe("second");
	});

	test("override invalidates an already resolved singleton", () => {
		const TOKEN = createToken<{ value: string }>("TOKEN");

		const container = createContainer([
			provideFactory(TOKEN, {
				useFactory: () => ({ value: "first" }),
			}),
		]);

		const first = container.get(TOKEN);

		container.register(
			provideFactory(TOKEN, {
				useFactory: () => ({ value: "second" }),
			}),
			{ allowOverride: true },
		);

		const second = container.get(TOKEN);

		expect(first.value).toBe("first");
		expect(second.value).toBe("second");
		expect(first).not.toBe(second);
	});

	test("override on a missing token registers it", () => {
		const TOKEN = createToken<string>("TOKEN");

		const container = createContainer();

		container.register(provideValue(TOKEN, "value"), { allowOverride: true });

		expect(container.get(TOKEN)).toBe("value");
	});

	test("override of a resolved disposable singleton throws", () => {
		const TOKEN = createToken<{ value: string }>("TOKEN");

		const container = createContainer([
			provideFactory(TOKEN, {
				useFactory: () => ({ value: "first" }),
				onDispose: () => {},
			}),
		]);

		container.get(TOKEN);

		expect(() =>
			container.register(
				provideFactory(TOKEN, { useFactory: () => ({ value: "second" }) }),
				{ allowOverride: true },
			),
		).toThrow(InvalidProviderError);
	});

	test("override of an unresolved disposable provider is allowed", () => {
		const TOKEN = createToken<{ value: string }>("TOKEN");

		const container = createContainer([
			provideFactory(TOKEN, {
				useFactory: () => ({ value: "first" }),
				onDispose: () => {},
			}),
		]);

		container.register(
			provideFactory(TOKEN, { useFactory: () => ({ value: "second" }) }),
			{ allowOverride: true },
		);

		expect(container.get(TOKEN).value).toBe("second");
	});

	test("override of a disposable singleton works after dispose", async () => {
		const TOKEN = createToken<{ value: string }>("TOKEN");

		const disposed: string[] = [];

		const container = createContainer([
			provideFactory(TOKEN, {
				useFactory: () => ({ value: "first" }),
				onDispose: () => {
					disposed.push("first");
				},
			}),
		]);

		container.get(TOKEN);

		await container.dispose();

		container.register(
			provideFactory(TOKEN, { useFactory: () => ({ value: "second" }) }),
			{ allowOverride: true },
		);

		expect(disposed).toEqual(["first"]);
		expect(container.get(TOKEN).value).toBe("second");
	});

	test("caches singleton factory provider", () => {
		const TOKEN = createToken<{ value: number }>("TOKEN");

		let calls = 0;

		const container = createContainer([
			provideFactory(TOKEN, {
				useFactory: () => {
					calls += 1;

					return { value: calls };
				},
			}),
		]);

		const first = container.get(TOKEN);
		const second = container.get(TOKEN);

		expect(first).toBe(second);
		expect(first.value).toBe(1);
		expect(second.value).toBe(1);
		expect(calls).toBe(1);
	});

	test("does not cache transient factory provider", () => {
		const TOKEN = createToken<{ value: number }>("TOKEN");

		let calls = 0;

		const container = createContainer([
			provideFactory(TOKEN, {
				scope: "transient",
				useFactory: () => {
					calls += 1;

					return { value: calls };
				},
			}),
		]);

		const first = container.get(TOKEN);
		const second = container.get(TOKEN);

		expect(first).not.toBe(second);
		expect(first.value).toBe(1);
		expect(second.value).toBe(2);
		expect(calls).toBe(2);
	});

	test("throws CircularDependencyError for circular deps", () => {
		const A = createToken<number>("A");
		const B = createToken<number>("B");

		const container = createContainer([
			provideFactory(A, {
				deps: {
					b: B,
				},
				useFactory: ({ b }) => b + 1,
			}),

			provideFactory(B, {
				deps: {
					a: A,
				},
				useFactory: ({ a }) => a + 1,
			}),
		]);

		expect(() => container.get(A)).toThrow(CircularDependencyError);

		expect(() => container.get(A)).toThrow(
			"Circular dependency detected: A -> B -> A",
		);
	});

	test("dispose calls onDispose for resolved singletons", async () => {
		const TOKEN = createToken<{ closed: boolean }>("TOKEN");

		const instance = { closed: false };

		const container = createContainer([
			provideFactory(TOKEN, {
				useFactory: () => instance,
				onDispose: (value) => {
					value.closed = true;
				},
			}),
		]);

		container.get(TOKEN);

		await container.dispose();

		expect(instance.closed).toBe(true);
	});

	test("dispose runs hooks in reverse creation order", async () => {
		const DEP = createToken<string>("DEP");
		const SERVICE = createToken<string>("SERVICE");

		const order: string[] = [];

		const container = createContainer([
			provideFactory(DEP, {
				useFactory: () => "dep",
				onDispose: () => {
					order.push("dep");
				},
			}),
			provideFactory(SERVICE, {
				deps: { dep: DEP },
				useFactory: () => "service",
				onDispose: () => {
					order.push("service");
				},
			}),
		]);

		container.get(SERVICE);

		await container.dispose();

		expect(order).toEqual(["service", "dep"]);
	});

	test("dispose awaits async onDispose hooks", async () => {
		const TOKEN = createToken<{ closed: boolean }>("TOKEN");

		const instance = { closed: false };

		const container = createContainer([
			provideFactory(TOKEN, {
				useFactory: () => instance,
				onDispose: async (value) => {
					await Promise.resolve();

					value.closed = true;
				},
			}),
		]);

		container.get(TOKEN);

		await container.dispose();

		expect(instance.closed).toBe(true);
	});

	test("dispose is idempotent", async () => {
		const TOKEN = createToken<string>("TOKEN");

		let calls = 0;

		const container = createContainer([
			provideFactory(TOKEN, {
				useFactory: () => "value",
				onDispose: () => {
					calls += 1;
				},
			}),
		]);

		container.get(TOKEN);

		await container.dispose();
		await container.dispose();

		expect(calls).toBe(1);
	});

	test("dispose does nothing for providers without onDispose", async () => {
		const TOKEN = createToken<string>("TOKEN");

		const container = createContainer([
			provideFactory(TOKEN, {
				useFactory: () => "value",
			}),
		]);

		container.get(TOKEN);

		await expect(container.dispose()).resolves.toBeUndefined();
	});

	test("dispose ignores unresolved instances", async () => {
		const SINGLETON = createToken<string>("SINGLETON");
		const UNUSED = createToken<string>("UNUSED");

		const disposed: string[] = [];

		const container = createContainer([
			provideFactory(SINGLETON, {
				useFactory: () => "singleton",
				onDispose: () => {
					disposed.push("singleton");
				},
			}),
			provideFactory(UNUSED, {
				useFactory: () => "unused",
				onDispose: () => {
					disposed.push("unused");
				},
			}),
		]);

		container.get(SINGLETON);

		await container.dispose();

		expect(disposed).toEqual(["singleton"]);
	});

	test("optional dependency resolves to undefined when absent", () => {
		const CONFIG = createToken<{ debug: boolean }>("CONFIG");
		const APP = createToken<{ debug: boolean }>("APP");

		const container = createContainer([
			provideFactory(APP, {
				deps: { config: optional(CONFIG) },
				useFactory: ({ config }) => ({ debug: config?.debug ?? false }),
			}),
		]);

		expect(container.get(APP)).toEqual({ debug: false });
	});

	test("optional dependency is satisfied by a provider registered on a child", () => {
		const CONFIG = createToken<{ debug: boolean }>("CONFIG");
		const APP = createToken<{ debug: boolean }>("APP");

		const root = createContainer([
			provideFactory(APP, {
				scope: "scoped",
				deps: { config: optional(CONFIG) },
				useFactory: ({ config }) => ({ debug: config?.debug ?? false }),
			}),
		]);

		const child = createChildContainer(root, [
			provideValue(CONFIG, { debug: true }),
		]);

		expect(child.get(APP)).toEqual({ debug: true });
	});

	test("get(optional(token)) returns undefined when the provider is absent", () => {
		const TOKEN = createToken<string>("TOKEN");

		const container = createContainer();

		expect(container.get(optional(TOKEN))).toBeUndefined();
	});

	test("get(optional(token)) returns the value when the provider exists", () => {
		const TOKEN = createToken<string>("TOKEN");

		const container = createContainer([provideValue(TOKEN, "value")]);

		const value = container.get(optional(TOKEN));

		expect(value).toBe("value");
		// @ts-expect-error value may be undefined
		value.length;
	});

	test("get(optional(token)) walks the parent chain", () => {
		const TOKEN = createToken<string>("TOKEN");

		const root = createContainer([provideValue(TOKEN, "value")]);
		const child = createChildContainer(root);

		expect(child.get(optional(TOKEN))).toBe("value");
	});

	test("child resolves providers inherited from the parent", () => {
		const TOKEN = createToken<string>("TOKEN");

		const root = createContainer([provideValue(TOKEN, "value")]);
		const child = createChildContainer(root);

		expect(child.get(TOKEN)).toBe("value");
	});

	test("singleton from the parent is shared across children", () => {
		const TOKEN = createToken<{ value: number }>("TOKEN");

		let calls = 0;

		const root = createContainer([
			provideFactory(TOKEN, {
				useFactory: () => {
					calls += 1;

					return { value: calls };
				},
			}),
		]);

		const childA = createChildContainer(root);
		const childB = createChildContainer(root);

		const fromA = childA.get(TOKEN);
		const fromB = childB.get(TOKEN);
		const fromRoot = root.get(TOKEN);

		expect(fromA).toBe(fromB);
		expect(fromA).toBe(fromRoot);
		expect(calls).toBe(1);
	});

	test("scoped provider yields one instance per child", () => {
		const TOKEN = createToken<{ value: number }>("TOKEN");

		let calls = 0;

		const root = createContainer([
			provideFactory(TOKEN, {
				scope: "scoped",
				useFactory: () => {
					calls += 1;

					return { value: calls };
				},
			}),
		]);

		const childA = createChildContainer(root);
		const childB = createChildContainer(root);

		const firstFromA = childA.get(TOKEN);
		const secondFromA = childA.get(TOKEN);
		const fromB = childB.get(TOKEN);

		expect(firstFromA).toBe(secondFromA);
		expect(firstFromA).not.toBe(fromB);
		expect(calls).toBe(2);
	});

	test("scoped provider from the root sees child-registered dependencies", () => {
		const REQUEST = createToken<{ id: number }>("REQUEST");
		const HANDLER = createToken<{ requestId: number }>("HANDLER");

		const root = createContainer([
			provideFactory(HANDLER, {
				scope: "scoped",
				deps: { request: REQUEST },
				useFactory: ({ request }) => ({ requestId: request.id }),
			}),
		]);

		const child = createChildContainer(root, [
			provideValue(REQUEST, { id: 42 }),
		]);

		expect(child.get(HANDLER).requestId).toBe(42);
	});

	test("child override does not affect the parent", () => {
		const TOKEN = createToken<string>("TOKEN");

		const root = createContainer([provideValue(TOKEN, "root")]);
		const child = createChildContainer(root, [provideValue(TOKEN, "child")]);

		expect(child.get(TOKEN)).toBe("child");
		expect(root.get(TOKEN)).toBe("root");
	});

	test("disposing a child leaves the parent intact", async () => {
		const PARENT_TOKEN = createToken<string>("PARENT_TOKEN");
		const CHILD_TOKEN = createToken<string>("CHILD_TOKEN");

		const disposed: string[] = [];

		const root = createContainer([
			provideFactory(PARENT_TOKEN, {
				useFactory: () => "parent",
				onDispose: () => {
					disposed.push("parent");
				},
			}),
		]);

		const child = createChildContainer(root, [
			provideFactory(CHILD_TOKEN, {
				useFactory: () => "child",
				onDispose: () => {
					disposed.push("child");
				},
			}),
		]);

		child.get(CHILD_TOKEN);
		root.get(PARENT_TOKEN);

		await child.dispose();

		expect(disposed).toEqual(["child"]);

		await root.dispose();

		expect(disposed).toEqual(["child", "parent"]);
	});

	test("rejects a foreign parent container implementation", () => {
		const foreignParent = {
			get: () => "foreign",
			has: () => true,
			register: () => undefined,
			dispose: () => Promise.resolve(),
		};

		expect(() =>
			createChildContainer(foreignParent as unknown as never),
		).toThrow(ContainerParentError);
	});

	test("rejects null-like parents with ContainerParentError", () => {
		expect(() => createChildContainer(undefined as never)).toThrow(
			ContainerParentError,
		);
	});

	test("accepts another di-craft parent, including a nested child", () => {
		const TOKEN = createToken<string>("TOKEN");
		const root = createContainer([provideValue(TOKEN, "root")]);
		const child = createChildContainer(root);
		const grandchild = createChildContainer(child);

		expect(grandchild.get(TOKEN)).toBe("root");
	});

	test("has walks the parent chain", () => {
		const TOKEN = createToken<string>("TOKEN");

		const root = createContainer([provideValue(TOKEN, "value")]);
		const child = createChildContainer(root);

		expect(child.has(TOKEN)).toBe(true);
		expect(root.has(TOKEN)).toBe(true);
	});

	test("throws MissingProviderError when no container in the chain has the token", () => {
		const TOKEN = createToken<string>("TOKEN");

		const root = createContainer();
		const child = createChildContainer(root);

		expect(() => child.get(TOKEN)).toThrow(MissingProviderError);
	});

	test("detects circular dependencies when resolving from a child", () => {
		const A = createToken<number>("A");
		const B = createToken<number>("B");

		const root = createContainer([
			provideFactory(A, {
				deps: { b: B },
				useFactory: ({ b }) => b + 1,
			}),
			provideFactory(B, {
				deps: { a: A },
				useFactory: ({ a }) => a + 1,
			}),
		]);

		const child = createChildContainer(root);

		expect(() => child.get(A)).toThrow(CircularDependencyError);
	});
});

describe("resolve memo consistency", () => {
	test("reuses cached instance on repeated resolve", () => {
		const TOKEN = createToken<{ value: number }>("TOKEN");
		let calls = 0;
		const container = createContainer([
			provideFactory(TOKEN, {
				useFactory: () => ({ value: ++calls }),
			}),
		]);

		const first = container.get(TOKEN);

		expect(container.get(TOKEN)).toBe(first);
		expect(container.get(TOKEN)).toBe(first);
		expect(calls).toBe(1);
	});

	test("parent override invalidates a child-scoped resolve memo", () => {
		const TOKEN = createToken<{ value: number }>("TOKEN");
		let calls = 0;
		const root = createContainer([
			provideFactory(TOKEN, { useFactory: () => ({ value: ++calls }) }),
		]);
		const child = createChildContainer(root);

		expect(child.get(TOKEN).value).toBe(1);
		expect(child.get(TOKEN).value).toBe(1);

		root.register(
			provideFactory(TOKEN, { useFactory: () => ({ value: ++calls }) }),
			{ allowOverride: true },
		);

		expect(child.get(TOKEN).value).toBe(2);
	});

	test("parent dispose invalidates a child-scoped resolve memo", async () => {
		const TOKEN = createToken<{ value: number }>("TOKEN");
		let calls = 0;
		const root = createContainer([
			provideFactory(TOKEN, {
				useFactory: () => ({ value: ++calls }),
				onDispose: () => {},
			}),
		]);
		const child = createChildContainer(root);

		expect(child.get(TOKEN).value).toBe(1);

		await root.dispose();

		expect(child.get(TOKEN).value).toBe(2);
	});

	test("child dispose invalidates the child's own memo", async () => {
		const TOKEN = createToken<{ value: number }>("TOKEN");
		let calls = 0;
		const root = createContainer([
			provideFactory(TOKEN, {
				scope: "scoped",
				useFactory: () => ({ value: ++calls }),
				onDispose: () => {},
			}),
		]);
		const child = createChildContainer(root);

		const first = child.get(TOKEN);

		expect(child.get(TOKEN)).toBe(first);

		await child.dispose();

		const second = child.get(TOKEN);

		expect(second).not.toBe(first);
		expect(second.value).toBe(2);
	});

	test("transient factories are never memoized", () => {
		const TOKEN = createToken<{ value: number }>("TOKEN");
		let calls = 0;
		const container = createContainer([
			provideFactory(TOKEN, {
				scope: "transient",
				useFactory: () => ({ value: ++calls }),
			}),
		]);

		expect(container.get(TOKEN).value).toBe(1);
		expect(container.get(TOKEN).value).toBe(2);
	});
});

describe("resolve memo override", () => {
	test("a child override after resolving through the parent is visible", () => {
		const TOKEN = createToken<{ value: number }>("TOKEN");
		let calls = 0;
		const root = createContainer([
			provideFactory(TOKEN, { useFactory: () => ({ value: ++calls }) }),
		]);
		const child = createChildContainer(root);
		const inherited = child.get(TOKEN);

		child.register(
			provideFactory(TOKEN, { useFactory: () => ({ value: 100 + ++calls }) }),
			{ allowOverride: true },
		);

		const local = child.get(TOKEN);

		expect(local).not.toBe(inherited);
		expect(local.value).toBe(102);
	});
});

describe("resolve memo safety", () => {
	test("a failed cycle does not poison the next resolve", () => {
		const A = createToken<number>("A");
		const B = createToken<number>("B");
		const root = createContainer([
			provideFactory(A, {
				deps: { b: B },
				useFactory: ({ b }) => b + 1,
			}),
			provideFactory(B, {
				deps: { a: A },
				useFactory: ({ a }) => a + 1,
			}),
		]);

		expect(() => root.get(A)).toThrow(CircularDependencyError);

		root.register(provideFactory(B, { useFactory: () => 41 }), {
			allowOverride: true,
		});

		expect(root.get(A)).toBe(42);
	});

	test("replace value provider between resolves is visible", () => {
		const TOKEN = createToken<string>("TOKEN");
		const container = createContainer([provideValue(TOKEN, "first")]);

		expect(container.get(TOKEN)).toBe("first");
		container.register(provideValue(TOKEN, "second"), { allowOverride: true });
		expect(container.get(TOKEN)).toBe("second");
	});

	test("a copied token resolves to the same instance", () => {
		const TOKEN = createToken<{ value: number }>("TOKEN");
		const container = createContainer([
			provideFactory(TOKEN, { useFactory: () => ({ value: 1 }) }),
		]);
		const copy = { ...TOKEN };

		expect(container.get(copy)).toBe(container.get(TOKEN));
	});

	test("transient never returns the same object", () => {
		const TOKEN = createToken<object>("TOKEN");
		const container = createContainer([
			provideFactory(TOKEN, {
				scope: "transient",
				useFactory: () => ({}),
			}),
		]);

		expect(container.get(TOKEN)).not.toBe(container.get(TOKEN));
	});
});
