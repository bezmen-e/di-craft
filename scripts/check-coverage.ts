#!/usr/bin/env bun
/**
 * Enforces line and function coverage floors over a Bun LCOV report.
 *
 * Bun reports coverage but does not fail `bun test --coverage` on thresholds
 * (its bunfig `coverageThreshold` only applies when coverage is always on).
 * This script reads `lcov.info`, sums the LCOV records, and exits non-zero
 * when a floor is missed. Thresholds come from COVERAGE_MIN_LINES and
 * COVERAGE_MIN_FUNCTIONS (percentages), defaulting to 95 and 90 — a buffer
 * below the current 99.8% / 95% so a missing test is caught without turning
 * every small uncovered branch into a CI failure.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

const reportPath = process.argv[2] ?? join(".var", "coverage", "lcov.info");
const lineFloor = Number(process.env.COVERAGE_MIN_LINES ?? "95");
const functionFloor = Number(process.env.COVERAGE_MIN_FUNCTIONS ?? "90");

if (!Number.isFinite(lineFloor) || !Number.isFinite(functionFloor)) {
	console.error("Coverage floors must be finite numbers.");
	process.exit(2);
}

let report: string;
try {
	report = readFileSync(reportPath, "utf8");
} catch {
	console.error(
		`Coverage report not found: ${reportPath}. Run the coverage task first.`,
	);
	process.exit(2);
}

let linesTotal = 0;
let linesHit = 0;
let functionsTotal = 0;
let functionsHit = 0;

for (const rawLine of report.split("\n")) {
	const line = rawLine.trim();

	if (line.startsWith("DA:")) {
		const [lineNumber, hits] = line.slice(3).split(",");
		if (lineNumber === undefined || hits === undefined) continue;
		linesTotal += 1;
		if (Number(hits) > 0) linesHit += 1;
	} else if (line.startsWith("FNF:")) {
		functionsTotal += Number(line.slice(4));
	} else if (line.startsWith("FNH:")) {
		functionsHit += Number(line.slice(4));
	}
}

if (linesTotal === 0 || functionsTotal === 0) {
	console.error(`Coverage report ${reportPath} has no records to check.`);
	process.exit(2);
}

const linePercent = (linesHit / linesTotal) * 100;
const functionPercent = (functionsHit / functionsTotal) * 100;

console.log(
	`Coverage: lines ${linePercent.toFixed(2)}% (floor ${lineFloor}%), functions ${functionPercent.toFixed(2)}% (floor ${functionFloor}%)`,
);

const failures: string[] = [];

if (linePercent < lineFloor) {
	failures.push(
		`line coverage ${linePercent.toFixed(2)}% is below ${lineFloor}% (${linesHit}/${linesTotal} lines)`,
	);
}

if (functionPercent < functionFloor) {
	failures.push(
		`function coverage ${functionPercent.toFixed(2)}% is below ${functionFloor}% (${functionsHit}/${functionsTotal} functions)`,
	);
}

if (failures.length > 0) {
	for (const failure of failures) console.error(`✗ ${failure}`);
	process.exit(1);
}

console.log("Coverage floors passed.");
