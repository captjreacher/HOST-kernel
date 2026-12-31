# Operating Model

## Governance Metadata

| Field | Value |
| --- | --- |
| Originating Objective | OBJ-002 |
| Status | Canonical |
| Version | 1.1 |
| Owner | HOST |
| Last reviewed | 2026-12-31 |
| Constitution | [OBJ-000](../constitution/ecosystem-constitution.md) |
| Related documents | [ADR-002](../architecture/ADR-002-host-kernel-operating-model.md), [kernel-0.1](kernel-0.1.md), [request-lifecycle](request-lifecycle.md), [objective-allocation](objective-allocation.md), [decision-framework](decision-framework.md), [governance-workflow](governance-workflow.md), [validation-framework](validation-framework.md), [context-refresh](context-refresh.md), [operating-principles](operating-principles.md), [ai-operating-rules](ai-operating-rules.md) |

## Purpose

The HOST Kernel operating model defines how governance moves from a request to a completed, traceable outcome.

It is the canonical process used by HOST, CONTEXT, Roadmap, and product repositories.

## Responsibilities

The Kernel owns:

- ecosystem governance
- Objective allocation
- lifecycle orchestration
- repository coordination
- traceability enforcement
- validation governance
- architecture compliance
- work admission
- work completion

The Kernel does not own:

- implementation
- product delivery detail
- repository-specific business logic
- data ownership inside CONTEXT
- planning detail inside Roadmap

## Operating Rules

- One request has one governing Objective.
- One Objective has one traceable path.
- One repository owns one responsibility boundary.
- One completed Objective must preserve validation and refresh canonical records where facts or decisions change.
- Applicable authority precedes implementation. An existing approved Objective or standing scope may authorize proportionate internal and routine work; new boundaries, high-impact changes and external commitments require the applicable decision and release gates. See the [Risk-proportionate governance standard](risk-proportionate-governance.md).

## Canonical Artefacts

The operating model is expressed through:

- request lifecycle
- objective allocation
- decision framework
- governance workflow
- validation framework
- context refresh
- operating principles
- AI operating rules
