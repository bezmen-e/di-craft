import type { Token } from "../token";
import { CircularDependencyError } from "./errors";

export class ResolutionContext {
	readonly path: Token<unknown>[] = [];
	readonly pathIds: symbol[] = [];

	enter(token: Token<unknown>): void {
		const cycleStartIndex = this.pathIds.indexOf(token.id);

		if (cycleStartIndex !== -1) {
			this.reportCycle(token, cycleStartIndex);
		}

		this.path.push(token);
		this.pathIds.push(token.id);
	}

	exit(): void {
		this.path.pop();
		this.pathIds.pop();
	}

	// Cold path: builds the circular-dependency error for a token repeated at
	// `startIndex` of the active path.
	reportCycle(token: Token<unknown>, startIndex: number): never {
		const cycle = this.path.slice(startIndex).map(({ name }) => name);

		cycle.push(token.name);

		throw new CircularDependencyError(cycle);
	}
}
