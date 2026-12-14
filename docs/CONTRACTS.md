# Contract profile 1.0.0

The initial wire freeze maps the semantic implementation handoff, delegated output, ownership ledger and evidence requirements to three closed JSON Schema 2020-12 records. Core owns these records. It has no execution dependencies. Existing prose handoffs need an explicit adapter before serialization. Pin the exact revision. Unknown fields and versions fail validation. Future changes require separate compatibility fixtures and an explicit migration before consumers opt in.

A TaskPacket declares intent. The agent identified by agent_id owns the write set. Read and write scopes are disjoint repository-relative areas. A single packet may reference external dependencies. Validate a closed batch to reject missing dependencies, cycles and unordered read/write or write/write conflicts. A path conflict is checked conservatively across case variants. An ordered overlap requires actual serialized execution by the orchestrator. A changed path must match the declared write scope including case.

The frozen flag, contract revision digest, capability names, security reference, acceptance criteria, budget and deadline are assertions. A trusted host must check the actual freeze, current time, identities, permissions, isolation, resource usage, dependencies and resolved filesystem scope. Requests convey no authority.

RunEvent and AgentResult carry runtime claims. Check the trusted operation and correlation, event ordering, evidence provenance, receipt signature, approval validity and observed effects independently. The validators check shape and declaration consistency only. A completed result needs evidence, a successful check and no unresolved blocker. Never put credentials, raw commands or private paths in evidence. Command and artifact fields are opaque identifiers. An unknown outcome requires reconciliation before any new effect.

## Interoperability

Use only decoded JSON data. At ingress reject duplicate keys, invalid Unicode, oversized frames and numeric spellings other than integers before conversion. UTC timestamps use second precision. Packet digests use SHA-256 of compact UTF-8 JSON with recursively sorted ASCII object keys and no Unicode normalization. A digest alone cannot authenticate a record.

Python 3.12 uses core_contracts.py with requirements.txt. TypeScript on Node 22.18+ uses packages/contracts/index.ts with pnpm 11.12. The common entry point is validate(kind, value). Use validateBatch / validate_batch for closed packet sets, validateReturn / validate_return for (packet, kind, value), and packetHash / packet_hash for a valid packet. Load only the bundled schemas. Their identifiers do not require network resolution.

Run from the checkout with Python dependencies and pytest available.

```sh
corepack pnpm install --frozen-lockfile --ignore-scripts
corepack pnpm run check
corepack pnpm test
python -m pytest -p no:cacheprovider -q
```

Both suites use fixtures/cases.json. Regenerate structural aliases with python scripts/types.py after an approved schema change.
