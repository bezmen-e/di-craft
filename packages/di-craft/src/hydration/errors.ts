import { DiError } from "../core/error";

/**
 * Error thrown when a hydration schema contains an empty token entry.
 */
export class HydrationSchemaError extends DiError {
	constructor(message: string) {
		super(message, "HydrationSchemaError");
	}
}

/**
 * Error thrown when a snapshot lacks a key required by the hydration schema.
 */
export class MissingHydrationSnapshotError extends DiError {
	constructor(key: string) {
		super(
			`Missing hydration snapshot for key "${key}".`,
			"MissingHydrationSnapshotError",
		);
	}
}
