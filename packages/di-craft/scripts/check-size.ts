#!/usr/bin/env bun
/**
 * Enforces package build-size budgets.
 *
 * Usage:
 *   bun scripts/check-size.ts [--baseline path] [--record]
 *
 * The baseline records the packed npm tarball size and each publishable ESM
 * entry point (raw + gzip). CI fails when any metric grows past its recorded
 * baseline by more than the percentage tolerance (default 10%, override with
 * SIZE_BUDGET_TOLERANCE_PERCENT).
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { gzipSync } from "node:zlib";

const packageRoot = resolve(import.meta.dir, "..");
const args = process.argv.slice(2);
const baselineArgIndex = args.indexOf("--baseline");
const baselinePath = resolve(
	packageRoot,
	baselineArgIndex >= 0
		? (args[baselineArgIndex + 1] ?? "")
		: "size-baseline.json",
);
const record = args.includes("--record");
const tolerance = Number(process.env.SIZE_BUDGET_TOLERANCE_PERCENT ?? "10");

if (!Number.isFinite(tolerance) || tolerance < 0) {
	console.error("SIZE_BUDGET_TOLERANCE_PERCENT must be a non-negative number.");
	process.exit(2);
}

const entries = [
	"dist/index.mjs",
	"dist/hydration.mjs",
	"dist/node.mjs",
	"dist/next/server.mjs",
	"dist/next/client.mjs",
];

function measureEntries(): Record<string, { raw: number; gzip: number }> {
	const result: Record<string, { raw: number; gzip: number }> = {};
	for (const entry of entries) {
		const path = join(packageRoot, entry);
		if (!existsSync(path)) {
			throw new Error(`${entry} is missing. Run the package build first.`);
		}
		const data = readFileSync(path);
		result[entry] = { raw: data.length, gzip: gzipSync(data).length };
	}
	return result;
}

function measureTarball(): { size: number; unpackedSize: number } {
	const proc = Bun.spawnSync(
		["npm", "pack", "--dry-run", "--json", "--ignore-scripts"],
		{ cwd: packageRoot, stdout: "pipe", stderr: "pipe" },
	);
	if (proc.exitCode !== 0) {
		throw new Error(
			`npm pack --dry-run failed: ${new TextDecoder().decode(proc.stderr)}`,
		);
	}
	const parsed = JSON.parse(new TextDecoder().decode(proc.stdout)) as Array<{
		size: number;
		unpackedSize: number;
	}>;
	const pack = parsed[0];
	if (!pack) throw new Error("npm pack --dry-run returned no metadata.");
	return { size: pack.size, unpackedSize: pack.unpackedSize };
}

const current = {
	entries: measureEntries(),
	tarball: measureTarball(),
};

if (record) {
	writeFileSync(baselinePath, `${JSON.stringify(current, null, "\t")}\n`);
	console.log(`Recorded package size baseline: ${baselinePath}`);
	process.exit(0);
}

if (!existsSync(baselinePath)) {
	console.error(`Package size baseline not found: ${baselinePath}`);
	process.exit(2);
}

type Baseline = typeof current;
const baseline = JSON.parse(readFileSync(baselinePath, "utf8")) as Baseline;
const failures: string[] = [];

function check(label: string, actual: number, allowed: number): void {
	const max = Math.ceil(allowed * (1 + tolerance / 100));
	const delta = actual - allowed;
	const pct = allowed === 0 ? 0 : (delta / allowed) * 100;
	const status = actual > max ? "✗" : "✓";
	console.log(
		`${status} ${label}: ${actual} B (baseline ${allowed} B, ${delta >= 0 ? "+" : ""}${pct.toFixed(1)}%, max ${max} B)`,
	);
	if (actual > max) {
		failures.push(
			`${label} grew from ${allowed} to ${actual} bytes (max ${max})`,
		);
	}
}

check("tarball (packed)", current.tarball.size, baseline.tarball.size);
check(
	"tarball (unpacked)",
	current.tarball.unpackedSize,
	baseline.tarball.unpackedSize,
);

for (const entry of entries) {
	const recorded = baseline.entries[entry];
	if (!recorded) {
		failures.push(`Baseline is missing entry ${entry}`);
		continue;
	}
	const currentEntry = current.entries[entry];
	if (!currentEntry) {
		failures.push(`Current build is missing entry ${entry}`);
		continue;
	}
	check(`${entry} raw`, currentEntry.raw, recorded.raw);
	check(`${entry} gzip`, currentEntry.gzip, recorded.gzip);
}

if (failures.length > 0) {
	console.error("\nPackage size budget exceeded:");
	for (const failure of failures) console.error(`- ${failure}`);
	process.exit(1);
}
console.log(`Package size budgets passed (tolerance ${tolerance}%).`);
