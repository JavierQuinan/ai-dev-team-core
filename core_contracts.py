"""Local-only validation for decoded Core wire objects. No authority is granted."""

import hashlib
import json
import re
from datetime import datetime
from pathlib import Path

from jsonschema import Draft202012Validator
from referencing import Registry, Resource


def _schema(name: str) -> dict:
    path = Path(__file__).parent / "schemas" / (name + ".schema.json")
    return json.loads(path.read_text(encoding="utf-8"))


_common = _schema("common")
_registry = Registry().with_resource(_common["$id"], Resource.from_contents(_common))
_validators = {
    name: Draft202012Validator(_schema(name), registry=_registry)
    for name in ("TaskPacket", "RunEvent", "AgentResult")
}
_reserved = re.compile(r"(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\..*)?", re.IGNORECASE)


def _wire(value, depth=0):
    if depth > 5:
        return False
    if type(value) is dict:
        return len(value) <= 32 and all(
            type(k) is str and _wire(v, depth + 1) for k, v in value.items()
        )
    if type(value) is list:
        return len(value) <= 64 and all(_wire(v, depth + 1) for v in value)
    if type(value) is str:
        return len(value) <= 512 and not re.search(r"[\ud800-\udfff]", value)
    return type(value) in (bool, int)


def _safe(path: str) -> bool:
    return all(
        not part.endswith(".") and not _reserved.fullmatch(part)
        for part in path.split("/")
    )


def _within(path: str, parent: str) -> bool:
    return (path.lower() + "/").startswith(parent.lower() + "/")


def _overlap(left: list[str], right: list[str]) -> bool:
    return any(_within(a, b) or _within(b, a) for a in left for b in right)


def validate(kind: str, value: object) -> bool:
    if (
        type(kind) is not str
        or kind not in _validators
        or type(value) is not dict
        or not _wire(value)
        or not _validators[kind].is_valid(value)
    ):
        return False
    try:
        datetime.fromisoformat(
            value["deadline" if kind == "TaskPacket" else "timestamp"]
        )
    except ValueError:
        return False
    if kind == "TaskPacket":
        read = value["ownership"]["read"]
        write = value["ownership"]["write"]
        return (
            value["task_id"] not in value["dependencies"]
            and all(_safe(p) for p in read + write)
            and not _overlap(read, write)
        )
    if kind == "AgentResult":
        refs = [e["artifact_ref"] for e in value["evidence"]]
        return len(set(refs)) == len(refs) and all(
            _safe(p) for p in value["changed_paths"]
        )
    return True


def packet_hash(packet: dict) -> str:
    if not validate("TaskPacket", packet):
        raise ValueError("invalid TaskPacket")
    wire = json.dumps(packet, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
    return hashlib.sha256(wire.encode()).hexdigest()


def validate_batch(packets: list[dict]) -> bool:
    """Validate a closed set of tasks for one freeze. Never schedule work."""
    if type(packets) is not list or not 1 <= len(packets) <= 64:
        return False
    tasks: dict[str, dict] = {}
    operations: set[str] = set()
    keys = (
        "tenant_id",
        "workspace_id",
        "run_id",
        "repository",
        "sha",
        "contract_revision",
    )
    for p in packets:
        if not validate("TaskPacket", p):
            return False
        if any(p[k] != packets[0][k] for k in keys):
            return False
        if p["task_id"] in tasks or p["operation"] in operations:
            return False
        tasks[p["task_id"]] = p
        operations.add(p["operation"])
    ancestors: dict[str, set[str]] = {}
    for task in tasks.values():
        seen: set[str] = set()
        pending = task["dependencies"][:]
        while pending:
            dep = pending.pop()
            if dep not in tasks or dep == task["task_id"]:
                return False
            if dep not in seen:
                seen.add(dep)
                pending.extend(tasks[dep]["dependencies"])
        ancestors[task["task_id"]] = seen
    for i, left in enumerate(packets):
        for right in packets[:i]:
            a, b = left["task_id"], right["task_id"]
            if b not in ancestors[a] and a not in ancestors[b]:
                x, y = left["ownership"], right["ownership"]
                if _overlap(x["write"], y["write"] + y["read"]) or _overlap(
                    y["write"], x["read"]
                ):
                    return False
    return True


def validate_return(packet: dict, kind: str, value: dict) -> bool:
    """Check declaration consistency only. Verify runtime provenance separately."""
    if kind not in ("RunEvent", "AgentResult") or not validate("TaskPacket", packet):
        return False
    if not validate(kind, value):
        return False
    keys = (
        "tenant_id",
        "workspace_id",
        "agent_id",
        "task_id",
        "run_id",
        "operation",
        "contract_revision",
        "security_ref",
    )
    if any(packet[key] != value[key] for key in keys):
        return False
    if kind == "RunEvent":
        return True
    return all(
        any(
            path == area or path.startswith(area + "/")
            for area in packet["ownership"]["write"]
        )
        for path in value["changed_paths"]
    ) and all(value["usage"][k] <= count for k, count in packet["budget"].items())
