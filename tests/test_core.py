import json
from pathlib import Path

import pytest
from jsonschema import Draft202012Validator

from core_contracts import packet_hash, validate, validate_batch, validate_return
from scripts.types import generate


def fixture(name):
    return json.loads(Path(f"fixtures/{name}.json").read_text(encoding="utf8"))


cases = fixture("cases")
packet = fixture("TaskPacket")


@pytest.mark.parametrize("case", cases["vectors"], ids=lambda c: c["name"])
def test_wire(case):
    kind = case["kind"]
    assert validate(kind, fixture(kind) | case["patch"]) is case["ok"]


@pytest.mark.parametrize("case", cases["graph"], ids=lambda c: c["name"])
def test_graph(case):
    assert validate_batch([packet | p for p in case["patch"]]) is case["ok"]


@pytest.mark.parametrize("case", cases["returned"], ids=lambda c: c["name"])
def test_return(case):
    assert (
        validate_return(packet, "AgentResult", fixture("AgentResult") | case["patch"])
        is case["ok"]
    )


def test_frozen_digest():
    assert (
        packet_hash(packet)
        == "cbde83e298c3b24f1bb25d3674eb21f339916e02bca340bcc16c2db624d4580f"
    )


def test_types_and_schemas():
    assert Path("packages/contracts/types.ts").read_text(encoding="utf8") == generate()
    for path in Path("schemas").glob("*.schema.json"):
        Draft202012Validator.check_schema(json.loads(path.read_text(encoding="utf8")))


def test_all_required():
    for kind in ("TaskPacket", "RunEvent", "AgentResult"):
        value = fixture(kind)
        for key in value:
            assert not validate(kind, {k: v for k, v in value.items() if k != key})


def test_case_does_not_expand_write_scope():
    p = packet | {"ownership": {"read": [], "write": ["src"]}}
    assert validate_return(
        p, "AgentResult", fixture("AgentResult") | {"changed_paths": ["src/file"]}
    )
    assert not validate_return(
        p, "AgentResult", fixture("AgentResult") | {"changed_paths": ["SRC/file"]}
    )
