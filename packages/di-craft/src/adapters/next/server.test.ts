import { describe, expect, test } from "bun:test";

import {
	createToken,
	DiError,
	provideFactory,
	provideValue,
	Scopes,
} from "../../index";
import { NextRuntimeError } from "./errors";
import {
	createNextDi,
	dehydrate,
	type Hydratable,
	type HydrationSchema,
	type RequestCache,
} from "./server";

type UserSnapshot = {
	readonly users: readonly string[];
};

class UserState implements Hydratable<UserSnapshot> {
	private readonly users: readonly string[];

	constructor(users: readonly string[]) {
		this.users = users;
	}

	dehydrate(): UserSnapshot {
		return {
			users: this.users,
		};
	}

	hydrate(_snapshot: UserSnapshot): void {}
}

const requestCache: RequestCache = <T>(factory: () => T): (() => T) => {
	let cachedValue: T | undefined;
	let hasCachedValue = false;

	return (): T => {
		if (!hasCachedValue) {
			cachedValue = factory();
			hasCachedValue = true;
		}

		return cachedValue as T;
	};
};

describe("next/server", () => {
	test("creates a root container with root providers", () => {
		const CONFIG = createToken<{ readonly baseUrl: string }>("CONFIG");

		const di = createNextDi({
			cache: requestCache,
			providers: [provideValue(CONFIG, { baseUrl: "https://example.com" })],
		});

		expect(di.getRootContainer().get(CONFIG)).toEqual({
			baseUrl: "https://example.com",
		});
	});

	test("returns one cached child container for the current request", () => {
		const CONFIG = createToken<string>("CONFIG");

		const di = createNextDi({
			cache: requestCache,
			providers: [provideValue(CONFIG, "root")],
		});

		const first = di.getRequestContainer();
		const second = di.getRequestContainer();

		expect(first).toBe(second);
		expect(first.get(CONFIG)).toBe("root");
	});

	test("registers request providers in the cached child container", () => {
		const REQUEST_ID = createToken<number>("REQUEST_ID");

		let calls = 0;

		const di = createNextDi({
			cache: requestCache,
			requestProviders: () => {
				calls += 1;

				return [provideValue(REQUEST_ID, calls)];
			},
		});

		const first = di.getRequestContainer();
		const second = di.getRequestContainer();

		expect(first).toBe(second);
		expect(first.get(REQUEST_ID)).toBe(1);
		expect(calls).toBe(1);
	});

	test("creates fresh manual request containers", () => {
		const REQUEST_STATE = createToken<{ readonly id: number }>("REQUEST_STATE");

		let calls = 0;

		const di = createNextDi({
			cache: requestCache,
			providers: [
				provideFactory(REQUEST_STATE, {
					scope: Scopes.Scoped,
					useFactory: () => {
						calls += 1;

						return { id: calls };
					},
				}),
			],
		});

		const first = di.createRequestContainer();
		const second = di.createRequestContainer();

		expect(first.get(REQUEST_STATE)).toBe(first.get(REQUEST_STATE));
		expect(first.get(REQUEST_STATE)).toEqual({ id: 1 });
		expect(second.get(REQUEST_STATE)).toEqual({ id: 2 });
	});

	test("registers request providers in manual request containers", () => {
		const REQUEST_ID = createToken<number>("REQUEST_ID");

		let calls = 0;

		const di = createNextDi({
			cache: requestCache,
			requestProviders: () => {
				calls += 1;

				return [provideValue(REQUEST_ID, calls)];
			},
		});

		const first = di.createRequestContainer();
		const second = di.createRequestContainer();

		expect(first.get(REQUEST_ID)).toBe(1);
		expect(second.get(REQUEST_ID)).toBe(2);
		expect(calls).toBe(2);
	});

	test("never shares the cached render container with fresh request runs", async () => {
		const REQUEST_STATE = createToken<{ readonly id: number }>("REQUEST_STATE");
		let calls = 0;

		const di = createNextDi({
			cache: requestCache,
			providers: [
				provideFactory(REQUEST_STATE, {
					scope: Scopes.Scoped,
					useFactory: () => {
						calls += 1;

						return { id: calls };
					},
				}),
			],
		});

		const renderContainer = di.getRequestContainer();
		const renderState = renderContainer.get(REQUEST_STATE);
		const seen: Array<{ readonly id: number }> = [];

		await di.runWithFreshRequestContainer({
			run: (container) => {
				seen.push(container.get(REQUEST_STATE));
			},
		});

		await di.runWithFreshRequestContainer({
			run: (container) => {
				seen.push(container.get(REQUEST_STATE));
			},
		});

		expect(seen[0]).not.toBe(renderState);
		expect(seen[0]).not.toBe(seen[1]);
		expect(renderContainer.get(REQUEST_STATE)).toBe(renderState);
	});

	test("runs work with a disposable request container", async () => {
		const RESOURCE = createToken<{ readonly id: number }>("RESOURCE");

		const disposed: number[] = [];
		const di = createNextDi({
			cache: requestCache,
			providers: [
				provideFactory(RESOURCE, {
					scope: Scopes.Scoped,
					useFactory: () => ({ id: 1 }),
					onDispose: (resource) => {
						disposed.push(resource.id);
					},
				}),
			],
		});

		const result = await di.runWithFreshRequestContainer({
			run: (container) => container.get(RESOURCE).id,
		});

		expect(result).toBe(1);
		expect(disposed).toEqual([1]);
	});

	test("disposes a request container when work throws", async () => {
		const RESOURCE = createToken<{ readonly id: number }>("RESOURCE");

		const disposed: number[] = [];
		const di = createNextDi({
			cache: requestCache,
			providers: [
				provideFactory(RESOURCE, {
					scope: Scopes.Scoped,
					useFactory: () => ({ id: 1 }),
					onDispose: (resource) => {
						disposed.push(resource.id);
					},
				}),
			],
		});

		await expect(
			di.runWithFreshRequestContainer({
				run: (container) => {
					container.get(RESOURCE);

					throw new Error("Route handler failed.");
				},
			}),
		).rejects.toThrow("Route handler failed.");
		expect(disposed).toEqual([1]);
	});

	test("dehydrates serializable state from the server container", () => {
		const USER_STATE = createToken<Hydratable<UserSnapshot>>("USER_STATE");
		const hydration = {
			user: USER_STATE,
		} satisfies HydrationSchema;

		const di = createNextDi({
			cache: requestCache,
			requestProviders: () => [
				provideValue(USER_STATE, new UserState(["Ada", "Grace"])),
			],
		});

		expect(
			dehydrate({
				container: di.getRequestContainer(),
				schema: hydration,
			}),
		).toEqual({
			user: {
				users: ["Ada", "Grace"],
			},
		});
	});

	test("passes request context to requestProviders for explicit scopes", async () => {
		type Audience = "human" | "preview";
		const TIMELINE = createToken<string>("TIMELINE");

		const di = createNextDi<Audience>({
			cache: requestCache,
			requestProviders: (context) =>
				context === "preview" ? [] : [provideValue(TIMELINE, "full timeline")],
		});

		await di.runWithFreshRequestContainer({
			context: "preview",
			run: async (container) => {
				expect(container.has(TIMELINE)).toBe(false);
			},
		});

		expect(di.createRequestContainer([], "human").get(TIMELINE)).toBe(
			"full timeline",
		);
	});

	test("creates RSC render containers without request metadata", () => {
		const seen: Array<string | undefined> = [];

		const di = createNextDi<string>({
			cache: requestCache,
			requestProviders: (context) => {
				seen.push(context);
				return [];
			},
		});

		di.getRequestContainer();

		expect(seen).toEqual([undefined]);
	});

	test("NextRuntimeError extends DiError", () => {
		const error = new NextRuntimeError("browser");

		expect(error).toBeInstanceOf(DiError);
		expect(error).toBeInstanceOf(Error);
		expect(error.name).toBe("NextRuntimeError");
	});

	test("throws when imported server helper is used in a browser runtime", () => {
		const descriptor = Object.getOwnPropertyDescriptor(globalThis, "window");

		Object.defineProperty(globalThis, "window", {
			configurable: true,
			value: {},
		});

		try {
			expect(() =>
				createNextDi({
					cache: requestCache,
				}),
			).toThrow(NextRuntimeError);
			expect(() =>
				createNextDi({
					cache: requestCache,
				}),
			).toThrow("di-craft/next/server can only be used in a server runtime.");
		} finally {
			if (descriptor) {
				Object.defineProperty(globalThis, "window", descriptor);
			} else {
				Reflect.deleteProperty(globalThis, "window");
			}
		}
	});
});
