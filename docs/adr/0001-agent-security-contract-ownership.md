# ADR-0001: Agent security contract ownership

Status: proposed

## Decision

AI Dev Team Core owns the provider-neutral wire contract for agent execution security context. RAIZO AI Engine may implement and validate the contract, while Cloud, SDK and Marketplace consume versioned Core artifacts. Consumers MUST NOT redefine security semantics.

The contract uses JSON Schema 2020-12 and SemVer. Breaking field or semantic changes require a new major schema version. Additive optional fields may use a compatible minor version only when older consumers can safely ignore them.

Authorization remains external to model output. Policy declarations are not enforcement. Runtime adapters must independently enforce identity, approval, credential, destination and egress controls.

## Security invariants

Credential grants are opaque references and contain no plaintext secret. A grant is bound to tenant, agent, run, tool, destination, scope and expiration. Reuse across any bound dimension is invalid. Unknown fields and unsupported major versions fail closed. High-risk actions require independent approval according to runtime policy.

## Dependency direction

Core -> publishes contracts and fixtures.
RAIZO AI Engine -> validates and applies local invariants.
SDK -> transports the contract without weakening it.
Cloud -> enforces credential brokerage, egress and revocation.
Marketplace -> executes cross-component conformance/regression tests.

Core imports none of those repositories.

## Provenance

The initial v1 contract is extracted from the security control-plane work validated in JavierQuinan/raizo-ai-engine PR #6. Core becomes the canonical distribution point after this ADR and conformance gate are accepted.
