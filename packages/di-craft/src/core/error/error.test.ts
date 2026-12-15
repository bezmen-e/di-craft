import { describe, expect, test } from "bun:test";

import { ContainerParentError } from "../container/errors";
import { InvalidProviderError } from "../provider";
import { DuplicateProviderError } from "../registry";
import {
	CircularDependencyError,
	InvalidDependencyError,
	MissingProviderError,
} from "../resolver";
import { DiError } from ".";

describe("DiError", () => {
	test("is an Error", () => {
		expect(new DiError("message")).toBeInstanceOf(Error);
		expect(new DiError("message").name).toBe("DiError");
	});

	test("keeps a custom name when one is provided", () => {
		expect(new DiError("message", "CustomError").name).toBe("CustomError");
	});

	test.each([
		["MissingProviderError", new MissingProviderError("TOKEN")],
		["InvalidDependencyError", new InvalidDependencyError("dep")],
		["CircularDependencyError", new CircularDependencyError(["A", "B"])],
		["DuplicateProviderError", new DuplicateProviderError("TOKEN")],
		["InvalidProviderError", new InvalidProviderError("invalid")],
		["ContainerParentError", new ContainerParentError()],
	])("%s extends DiError", (name, error) => {
		expect(error).toBeInstanceOf(DiError);
		expect(error).toBeInstanceOf(Error);
		expect(error.name).toBe(name);
	});
});
