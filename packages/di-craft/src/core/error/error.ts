type ErrorConstructorWithStackTrace = ErrorConstructor & {
	readonly captureStackTrace?: (
		error: Error,
		constructorFunction: (...args: never[]) => unknown,
	) => void;
};

/** Base class for all errors thrown by di-craft. */
export class DiError extends Error {
	constructor(message: string, name = "DiError") {
		super(message);

		// Explicit names are passed by every subclass: bundled output can be
		// minified, so `name` must not depend on class/function names.
		this.name = name;

		const errorConstructor = Error as ErrorConstructorWithStackTrace;
		const classConstructor = this.constructor as (...args: never[]) => unknown;

		if (errorConstructor.captureStackTrace) {
			errorConstructor.captureStackTrace(this, classConstructor);
		}
	}
}
