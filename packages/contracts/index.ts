import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { Ajv2020 } from "ajv/dist/2020.js";
import type { AgentResult, RunEvent, TaskPacket } from "./types.ts";

export type { AgentResult, RunEvent, TaskPacket } from "./types.ts";

const schema = (name: string) =>
	JSON.parse(
		readFileSync(
			new URL(`../../schemas/${name}.schema.json`, import.meta.url),
			"utf8",
		),
	);
const ajv = new Ajv2020({ strict: true, ownProperties: true });
ajv.addSchema(schema("common"));
const validators = {
	TaskPacket: ajv.compile<TaskPacket>(schema("TaskPacket")),
	AgentResult: ajv.compile<AgentResult>(schema("AgentResult")),
	RunEvent: ajv.compile<RunEvent>(schema("RunEvent")),
};
function wire(value: unknown, depth = 0): boolean {
	if (depth > 5) return false;
	if (typeof value === "string")
		return value.length <= 1024 && value.isWellFormed();
	if (typeof value === "number") return Number.isSafeInteger(value);
	if (!value || typeof value !== "object") return typeof value === "boolean";
	if (Array.isArray(value)) {
		if (value.length > 64 || Reflect.ownKeys(value).length !== value.length + 1)
			return false;
		for (let i = 0; i < value.length; i++) {
			const d = Object.getOwnPropertyDescriptor(value, i);
			if (!d?.enumerable || !("value" in d) || !wire(d.value, depth + 1))
				return false;
		}
		return true;
	}
	if (Object.getPrototypeOf(value) !== Object.prototype) return false;
	const keys = Reflect.ownKeys(value);
	return (
		keys.length <= 32 &&
		keys.every((k) => {
			const d = Object.getOwnPropertyDescriptor(value, k);
			return (
				typeof k === "string" &&
				!!d?.enumerable &&
				"value" in d &&
				wire(d.value, depth + 1)
			);
		})
	);
}
function safe(path: string) {
	return path
		.split("/")
		.every(
			(part) =>
				!part.endsWith(".") &&
				!/^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(\..*)?$/i.test(part),
		);
}
function within(a: string, b: string) {
	return `${a.toLowerCase()}/`.startsWith(`${b.toLowerCase()}/`);
}
function overlap(a: string[], b: string[]) {
	return a.some((i) => b.some((j) => within(i, j) || within(j, i)));
}
function utc(s: string) {
	const date = new Date(s);
	return (
		Number.isFinite(date.getTime()) &&
		date.toISOString() === `${s.slice(0, -1)}.000Z`
	);
}
export function validate(
	kind: "TaskPacket",
	value: unknown,
): value is TaskPacket;
export function validate(
	kind: "AgentResult",
	value: unknown,
): value is AgentResult;
export function validate(kind: "RunEvent", value: unknown): value is RunEvent;
export function validate(kind: string, value: unknown): boolean;
export function validate(kind: string, value: unknown): boolean {
	try {
		if (!wire(value)) return false;
		switch (kind) {
			case "TaskPacket": {
				if (!validators.TaskPacket(value) || !utc(value.deadline)) return false;
				const { read, write } = value.ownership;
				return (
					!value.dependencies.includes(value.task_id) &&
					read.every(safe) &&
					write.every(safe) &&
					!overlap(read, write)
				);
			}
			case "AgentResult": {
				if (!validators.AgentResult(value) || !utc(value.timestamp))
					return false;
				const refs = value.evidence.map((e) => e.artifact_ref);
				return (
					value.changed_paths.every(safe) && new Set(refs).size === refs.length
				);
			}
			case "RunEvent":
				return validators.RunEvent(value) && utc(value.timestamp);
			default:
				return false;
		}
	} catch {
		return false;
	}
}
export function packetHash(packet: unknown): string {
	if (!validate("TaskPacket", packet)) throw new Error("invalid TaskPacket");
	const bytes = JSON.stringify(packet, (_, v) =>
		v && typeof v === "object" && !Array.isArray(v)
			? Object.fromEntries(
					Object.keys(v)
						.sort()
						.map((k) => [k, v[k]]),
				)
			: v,
	);
	return createHash("sha256").update(bytes).digest("hex");
}
export function validateBatch(packets: unknown): packets is TaskPacket[] {
	if (!Array.isArray(packets) || !packets.length || packets.length > 64)
		return false;
	const tasks = new Map<string, TaskPacket>();
	const operations = new Set<string>();
	const keys = [
		"tenant_id",
		"workspace_id",
		"run_id",
		"repository",
		"sha",
		"contract_revision",
	] as const;
	for (const p of packets) {
		if (
			!validate("TaskPacket", p) ||
			keys.some((k) => p[k] !== packets[0][k]) ||
			tasks.has(p.task_id) ||
			operations.has(p.operation)
		)
			return false;
		tasks.set(p.task_id, p);
		operations.add(p.operation);
	}
	const ancestors = new Map<string, Set<string>>();
	for (const task of tasks.values()) {
		const seen = new Set<string>();
		const pending = task.dependencies.slice();
		while (pending.length) {
			const dep = pending.pop();
			if (dep === undefined) return false;
			const other = tasks.get(dep);
			if (!other || dep === task.task_id) return false;
			if (!seen.has(dep)) {
				seen.add(dep);
				pending.push(...other.dependencies);
			}
		}
		ancestors.set(task.task_id, seen);
	}
	const list = [...tasks.values()];
	return list.every((p, i) =>
		list
			.slice(0, i)
			.every(
				(q) =>
					ancestors.get(p.task_id)?.has(q.task_id) ||
					ancestors.get(q.task_id)?.has(p.task_id) ||
					(!overlap(
						p.ownership.write,
						q.ownership.write.concat(q.ownership.read),
					) &&
						!overlap(q.ownership.write, p.ownership.read)),
			),
	);
}

/** Check declaration consistency only. Verify runtime provenance separately. */
export function validateReturn(
	packet: unknown,
	kind: string,
	value: unknown,
): boolean {
	if (!validate("TaskPacket", packet)) return false;
	const keys = [
		"tenant_id",
		"workspace_id",
		"agent_id",
		"task_id",
		"run_id",
		"operation",
		"contract_revision",
		"security_ref",
	] as const;
	const bound = (v: AgentResult | RunEvent) =>
		keys.every((k) => v[k] === packet[k]);
	if (kind === "RunEvent") return validate("RunEvent", value) && bound(value);
	if (
		kind !== "AgentResult" ||
		!validate("AgentResult", value) ||
		!bound(value)
	)
		return false;
	return (
		value.changed_paths.every((p) =>
			packet.ownership.write.some(
				(area) => p === area || p.startsWith(area + "/"),
			),
		) &&
		value.usage.tokens <= packet.budget.tokens &&
		value.usage.seconds <= packet.budget.seconds
	);
}
