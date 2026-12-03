import json
from pathlib import Path

import pytest
from jsonschema import Draft202012Validator, FormatChecker
from jsonschema.exceptions import ValidationError

ROOT = Path(__file__).parents[1]
SCHEMA = json.loads(
    (ROOT / "schemas/security/agent-security-context-1.0.0.schema.json").read_text()
)
VALIDATOR = Draft202012Validator(SCHEMA, format_checker=FormatChecker())


def fixture(name: str) -> dict:
    return json.loads((ROOT / f"tests/fixtures/security/{name}.json").read_text())


def test_schema_is_valid_draft_2020_12():
    Draft202012Validator.check_schema(SCHEMA)


def test_valid_security_context_conforms():
    VALIDATOR.validate(fixture("valid"))


@pytest.mark.parametrize("name", ["invalid-unknown-field", "invalid-missing-binding"])
def test_invalid_security_context_fails_closed(name: str):
    with pytest.raises(ValidationError):
        VALIDATOR.validate(fixture(name))
