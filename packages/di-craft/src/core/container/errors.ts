import { DiError } from "../error";

/**
 * Error thrown when a child container is created with a parent that is not a
 * di-craft container.
 */
export class ContainerParentError extends DiError {
	constructor() {
		super(
			"createChildContainer() requires a parent created by createContainer() or createChildContainer().",
			"ContainerParentError",
		);
	}
}
