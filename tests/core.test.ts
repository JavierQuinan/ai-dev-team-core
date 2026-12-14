import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
	packetHash,
	validate,
	validateBatch,
	validateReturn,
} from "../packages/contracts/index.ts";

const fixture = (name: string) =>
	JSON.parse(readFileSync(`fixtures/${name}.json`, "utf8"));
const cases = fixture("cases");
const packet = fixture("TaskPacket");
for (const c of cases.vectors)
	test(c.name, () =>
		assert.equal(validate(c.kind, { ...fixture(c.kind), ...c.patch }), c.ok),
	);
for (const c of cases.graph)
	test(c.name, () =>
		assert.equal(
			validateBatch(c.patch.map((p: object) => ({ ...packet, ...p }))),
			c.ok,
		),
	);
for (const c of cases.returned)
	test(c.name, () =>
		assert.equal(
			validateReturn(packet, "AgentResult", {
				...fixture("AgentResult"),
				...c.patch,
			}),
			c.ok,
		),
	);
test("frozen digest", () =>
	assert.equal(
		packetHash(packet),
		"cbde83e298c3b24f1bb25d3674eb21f339916e02bca340bcc16c2db624d4580f",
	));
test("all fields required", () => {
	for (const kind of ["TaskPacket", "RunEvent", "AgentResult"]) {
		const value = fixture(kind);
		for (const key of Object.keys(value)) {
			const partial = { ...value };
			delete partial[key];
			assert.equal(validate(kind, partial), false);
		}
	}
});
test("accessor rejected", () => {
	let calls = 0;
	assert.equal(
		validate("TaskPacket", {
			...packet,
			get task_id() {
				calls++;
				return "task";
			},
		}),
		false,
	);
	assert.equal(calls, 0);
});
test("case does not expand write scope", () => {
	const p = { ...packet, ownership: { read: [], write: ["src"] } };
	assert(
		validateReturn(p, "AgentResult", {
			...fixture("AgentResult"),
			changed_paths: ["src/file"],
		}),
	);
	assert(
		!validateReturn(p, "AgentResult", {
			...fixture("AgentResult"),
			changed_paths: ["SRC/file"],
		}),
	);
});
