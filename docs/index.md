# HOST Governance Index

This index is the onboarding map for the HOST governance framework.

## Governance Metadata

| Field | Value |
| --- | --- |
| Originating Objective | OBJ-006 |
| Status | Governance Baseline Approved |
| Version | 1.1 |
| Owner | HOST |
| Last reviewed | 2026-12-31 |
| Constitution | [OBJ-000](constitution/ecosystem-constitution.md) |
| Related documents | [OBJ-001](taxonomy/taxonomy-registry.md), [OBJ-002](kernel/operating-model.md), [HOST-0](architecture/system-architecture.md), [OBJ-003](services/registry-service-specification.md), [OBJ-004](context/context-domain-model.md), [OBJ-005](lifecycle/ecosystem-state-machine.md), [ADR-005](architecture/ADR-005-context-persistence-api-boundary.md), [ADR-006](architecture/ADR-006-application-layer-architecture-baseline.md), [ADR-007](architecture/ADR-007-transport-adapter-architecture-baseline.md), [ADR-008](architecture/ADR-008-integration-layer-architecture-baseline.md) |

## Start Here

1. [OBJ-000 - Ecosystem Constitution](constitution/ecosystem-constitution.md)
2. [OBJ-001 - Ecosystem Taxonomy Registry](taxonomy/taxonomy-registry.md)
3. [OBJ-002 - HOST Kernel Operating Model](kernel/operating-model.md)
4. [HOST-0 - Ecosystem System Architecture](architecture/system-architecture.md)
5. [ADR-001](architecture/ADR-001-ecosystem-taxonomy-and-numbering.md)
6. [ADR-002](architecture/ADR-002-host-kernel-operating-model.md)

## Foundation Documents

| Document | Purpose |
| --- | --- |
| [OBJ-000](constitution/ecosystem-constitution.md) | Entry point for the ecosystem constitution |
| [OBJ-001](taxonomy/taxonomy-registry.md) | Canonical taxonomy, numbering, ownership, and traceability model |
| [OBJ-002](kernel/operating-model.md) | Canonical governance operating model |
| [HOST-0](architecture/system-architecture.md) | Canonical system architecture bridge between governance and implementation |
| [OBJ-003](services/registry-service-specification.md) | Registry service behaviour specification |
| [OBJ-004](context/context-domain-model.md) | Canonical CONTEXT conceptual model |
| [OBJ-005](lifecycle/ecosystem-state-machine.md) | Canonical lifecycle state machine |
| [OBJ-010](objectives/OBJ-010-shared-infrastructure-activation.md) | Shared infrastructure governance activation objective |

## Supporting Canonical Documents

| Document | Purpose |
| --- | --- |
| [taxonomy hierarchy](taxonomy/taxonomy-hierarchy.md) | Full ecosystem hierarchy |
| [numbering standards](taxonomy/numbering-standards.md) | Identifier model |
| [object definitions](taxonomy/object-definitions.md) | Canonical object meanings |
| [repository ownership](taxonomy/repository-ownership.md) | Responsibility boundaries |
| [capability registry](taxonomy/capability-registry.md) | Shared capability names and owners |
| [traceability model](taxonomy/traceability-model.md) | Lineage through the ecosystem |
| [naming conventions](taxonomy/naming-conventions.md) | Canonical naming rules |
| [Risk-proportionate governance](kernel/risk-proportionate-governance.md) | Admission, authority, evidence and completion requirements |
| [kernel request lifecycle](kernel/request-lifecycle.md) | Request progression through governance |
| [kernel objective allocation](kernel/objective-allocation.md) | Objective assignment rules |
| [kernel decision framework](kernel/decision-framework.md) | Decision governance rules |
| [kernel governance workflow](kernel/governance-workflow.md) | Governance operating workflow |
| [kernel validation framework](kernel/validation-framework.md) | Validation rules and expectations |
| [kernel context refresh](kernel/context-refresh.md) | Context update rules |
| [kernel operating principles](kernel/operating-principles.md) | Constitutional operating principles |
| [kernel AI operating rules](kernel/ai-operating-rules.md) | Rules for human and AI sessions |
| [kernel API architecture](architecture/kernel-api.md) | Runtime facade and endpoint constraints |
| [application layer architecture](architecture/application-layer.md) | HOST-3 boundary for orchestration, persistence-backed APIs, runtime request context propagation, and the frozen API Host |
| [transport layer architecture](architecture/transport-layer.md) | Canonical Transport Layer and runtime-edge packages, including runtime contracts and bootstrap composition above the frozen API Host protocol |
| [runtime architecture](architecture/runtime-architecture.md) | Canonical runtime composition stack including the implemented Integration Foundation, event foundation, workflow runtime, execution runtime, and durable execution state layer above runtime composition |
| [integration layer architecture](architecture/integration-layer.md) | HOST-4 boundary and implementation foundation for reusable external integrations above runtime composition and below products, including durable execution state and recovery |
| [integration platform](architecture/integration-platform.md) | Canonical HOST-4 platform baseline covering package responsibilities, execution flow, event flow, persistence flow and recovery flow; historical integration baseline, no required operator runtime adoption |
| [event architecture](architecture/event-architecture.md) | Canonical immutable event model, event registry, publication contracts, and workflow trigger primitives for future integrations |
| [workflow architecture](architecture/workflow-architecture.md) | Canonical workflow definitions, registry, execution context/state, and deterministic lifecycle contracts for future integrations |
| [execution architecture](architecture/execution-architecture.md) | Canonical execution instances, registry, dispatch coordination, context propagation, durable state persistence, and deterministic recovery contracts for future integrations |
| [ADR-009](architecture/ADR-009-integration-platform-baseline.md) | Freeze of HOST-4 as the Integration Platform Baseline v1.0, including package catalogue, layering rules, extension model, and compatibility expectations |
| [MCP integration runtime](architecture/mcp-integration.md) | Reference MCP implementation proving the Integration Layer through `@host/integration-mcp` |
| [ADR-005](architecture/ADR-005-context-persistence-api-boundary.md) | Boundary between HOST-1 runtime context APIs and future persistence-backed application APIs |
| [ADR-006](architecture/ADR-006-application-layer-architecture-baseline.md) | Application Layer baseline and dependency rules for HOST-3 |
| [ADR-007](architecture/ADR-007-transport-adapter-architecture-baseline.md) | Transport Adapter Layer baseline and dependency rules above the frozen API Host protocol |
| [ADR-008](architecture/ADR-008-integration-layer-architecture-baseline.md) | Integration Layer baseline and dependency rules above runtime composition |
| [ADR-010](architecture/ADR-010-shared-infrastructure-ownership.md) | Shared infrastructure governance and MGRNZ execution ownership |
| [shared infrastructure contracts](contracts/shared-infrastructure-contracts.md) | Provider-neutral inventory, migration, backup, recovery and evidence contracts |
| [MGRNZ implementation handover](handover/mgrnz-shared-infrastructure.md) | Bounded operational handover |
| [Roadmap handover](roadmap/shared-infrastructure-activation.md) | Proposed sequencing for Roadmap acceptance |
| [security incident record](security/INC-2026-11-16-embedded-service-role-credential.md) | Apparent embedded service-role credential |
| [technical debt record](technical-debt/TD-2026-11-16-host-baseline-runtime-gaps.md) | Pre-existing runtime/package baseline gaps |

## Recommended Reading Order

Read these in order for the least ambiguity:

1. OBJ-000
2. OBJ-001
3. OBJ-002
4. HOST-0
5. ADR-001
6. ADR-002
7. OBJ-003
8. OBJ-004
9. OBJ-005

## Repository Map

- `HOST` owns governance and constitutional documents.
- `CONTEXT` owns canonical knowledge representation.
- `Roadmap` owns planning and sequencing.
- Product repositories own implementation and delivery artefacts.

## Notes

If a new document conflicts with one of the canonical documents listed here, the canonical document wins.
