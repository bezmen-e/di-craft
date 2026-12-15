import { HydrationSchemaError, MissingHydrationSnapshotError } from "./errors";
import type {
	DehydrateOptions,
	HydrateOptions,
	HydrationSchema,
	HydrationSnapshot,
	Serializable,
} from "./types";

/**
 * Reads serializable snapshots from hydratable entities declared in a schema.
 *
 * Use this on the server side before crossing into client-rendered UI. Only the
 * returned snapshot should cross the boundary, not the container or service
 * instances themselves. Each schema should cross once; send the snapshot that
 * a boundary needs, not every state the container holds.
 *
 * @example
 * ```ts
 * const hydration = { user: USER_STATE };
 * const snapshot = dehydrate({
 *   container: getRequestContainer(),
 *   schema: hydration,
 * });
 * ```
 *
 * @param options - Container and schema describing state to serialize.
 * @returns A serializable snapshot inferred from the schema.
 * @throws `Error` when the schema contains a missing token.
 */
export const dehydrate = <const TSchema extends HydrationSchema>(
	options: DehydrateOptions<TSchema>,
): HydrationSnapshot<TSchema> => {
	const snapshot: Record<string, Serializable> = {};

	for (const key of Object.keys(options.schema) as Array<keyof TSchema>) {
		const token = options.schema[key];
		const isMissingToken = token === undefined;
		const snapshotKey = String(key);

		if (isMissingToken) {
			throw new HydrationSchemaError(
				`Missing hydration token for key "${snapshotKey}".`,
			);
		}

		snapshot[snapshotKey] = options.container.get(token).dehydrate();
	}

	return snapshot as HydrationSnapshot<TSchema>;
};

/**
 * Restores serializable snapshots into hydratable entities declared in a schema.
 *
 * Use this with a client-safe container and the snapshot received from a server
 * render. Schemas may be hydrated incrementally: apply each schema when its
 * snapshot arrives, and hydrate the same token again to update it with a newer
 * snapshot.
 *
 * @example
 * ```ts
 * hydrate({
 *   container: clientContainer,
 *   schema: hydration,
 *   snapshot,
 * });
 * ```
 *
 * @param options - Client container, matching schema, and server snapshot.
 * @throws `Error` when the schema contains a missing token or the snapshot is
 * missing a required key.
 */
export const hydrate = <const TSchema extends HydrationSchema>(
	options: HydrateOptions<TSchema>,
): void => {
	const snapshotRecord = options.snapshot as Record<
		string,
		Serializable | undefined
	>;

	for (const key of Object.keys(options.schema) as Array<keyof TSchema>) {
		const token = options.schema[key];
		const snapshotKey = String(key);
		const value = snapshotRecord[snapshotKey];

		const isMissingToken = token === undefined;
		const isMissingSnapshot = value === undefined;

		if (isMissingToken) {
			throw new HydrationSchemaError(
				`Missing hydration token for key "${snapshotKey}".`,
			);
		}

		if (isMissingSnapshot) {
			throw new MissingHydrationSnapshotError(snapshotKey);
		}

		options.container.get(token).hydrate(value);
	}
};
