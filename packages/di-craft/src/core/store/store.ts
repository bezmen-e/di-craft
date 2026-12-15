import type { Token } from "../token";
import type { InstanceRecord, Store } from "./types";

// No failures return normally; one failure is rethrown as is; several become
// an `AggregateError`, so every failure reaches the caller.
const rethrowDisposeFailures = (failures: readonly unknown[]): void => {
	if (failures.length === 1) {
		throw failures[0];
	}

	if (failures.length > 1) {
		throw new AggregateError(
			failures,
			`${failures.length} onDispose hooks failed during container disposal.`,
		);
	}
};

class StoreClass implements Store {
	// Created on first write so containers that never cache skip the allocation.
	private instances: Map<symbol, InstanceRecord> | undefined;

	get(token: Token<unknown>): InstanceRecord | undefined {
		return this.instances?.get(token.id);
	}

	set(token: Token<unknown>, record: InstanceRecord): void {
		this.instances ??= new Map();
		this.instances.set(token.id, record);
	}

	delete(token: Token<unknown>): void {
		this.instances?.delete(token.id);
	}

	async dispose(): Promise<void> {
		const instances = this.instances;

		if (!instances) {
			return;
		}

		// Snapshot and clear first so dispose() is idempotent and re-entrancy safe.
		const records = [...instances.values()].reverse();

		instances.clear();

		const failures: unknown[] = [];

		// One failing hook must not skip cleanup of the remaining resources.
		for (const record of records) {
			if (record.onDispose) {
				try {
					await record.onDispose(record.value);
				} catch (error) {
					failures.push(error);
				}
			}
		}

		rethrowDisposeFailures(failures);
	}
}

export const createStore = (): Store => new StoreClass();
