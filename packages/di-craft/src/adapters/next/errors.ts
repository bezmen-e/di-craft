import { DiError } from "../../core/error";

/**
 * Error thrown when a server-only Next.js helper is called in a browser
 * runtime.
 */
export class NextRuntimeError extends DiError {
	constructor(message: string) {
		super(message, "NextRuntimeError");
	}
}
