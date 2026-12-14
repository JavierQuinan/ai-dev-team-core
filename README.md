<div align="center">

# AI Dev Team Core
**Open contracts for reliable AI software engineering**

[![License](https://img.shields.io/github/license/JavierQuinan/ai-dev-team-core)](LICENSE)
[![Release](https://img.shields.io/github/v/release/JavierQuinan/ai-dev-team-core)](https://github.com/JavierQuinan/ai-dev-team-core/releases)
[![Issues](https://img.shields.io/github/issues/JavierQuinan/ai-dev-team-core)](https://github.com/JavierQuinan/ai-dev-team-core/issues)

[Marketplace](https://github.com/JavierQuinan/ai-dev-team-marketplace) · [Architecture](docs/ARCHITECTURE.md) · [Roadmap](ROADMAP.md) · [Security](SECURITY.md)

</div>

> [Contract profile 1.0.0](docs/CONTRACTS.md) includes executable local validators and synthetic fixtures. No package release is claimed.

Core defines portable, versioned contracts for agent roles, task graphs, handoffs, evidence, permissions and evaluation. It is not a hosted service, provider client or commercial orchestration engine.

## Architecture
```mermaid
flowchart LR
  M[Marketplace] --> C[Core contracts]
  S[External adapters] --> C
  C --> E[Conformance fixtures]
```
## Planned modules
| Path | Responsibility |
|---|---|
| schemas/ | Canonical JSON Schema contracts |
| packages/contracts/ | Generated or validated TypeScript types |
| packages/policy/ | Portable policy definitions |
| packages/conformance/ | Positive and negative fixtures |
| docs/adr/ | Architecture decisions |
| tests/ | Contract and compatibility tests |

## Principles
Provider-neutral, deterministic validation, explicit versioning, deny-by-default capabilities, evidence over assertions. No credentials, private prompts, commercial routing, customer code or production telemetry.

## Getting involved
Read [the roadmap](ROADMAP.md) and [architecture](docs/ARCHITECTURE.md). Package installation instructions will be published only after a verified release.

## Sponsorship

[GitHub Sponsors](https://github.com/sponsors/JavierQuinan) helps fund development of open agent contracts, conformance fixtures, documentation and security review. Core is currently in foundation and specification development; sponsorship does not imply a released runtime or guaranteed deliverables.

Dedicated development or maintenance requires a separate written agreement.

## License
Apache-2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE). Third-party names do not imply endorsement.
