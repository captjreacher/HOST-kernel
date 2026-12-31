# Governance Workflow

## Governance Metadata

| Field | Value |
| --- | --- |
| Originating Objective | OBJ-002 |
| Status | Canonical |
| Version | 1.1 |
| Owner | HOST |
| Last reviewed | 2026-12-31 |
| Constitution | [OBJ-000](../constitution/ecosystem-constitution.md) |
| Related documents | [OBJ-002](operating-model.md), [OBJ-003](../services/registry-service-specification.md), [request-lifecycle](request-lifecycle.md), [objective-allocation](objective-allocation.md), [decision-framework](decision-framework.md), [validation-framework](validation-framework.md), [context-refresh](context-refresh.md), [operating-principles](operating-principles.md), [ai-operating-rules](ai-operating-rules.md) |

## Purpose

The governance workflow describes how the Kernel admits, reviews, approves, and closes work.

## Workflow

1. Receive the request.
2. Identify the existing Objective or determine if allocation is required before governed implementation.
3. Classify scope, actual impact and authority using the [risk standard](risk-proportionate-governance.md).
4. Decide whether clarification is required.
5. Determine the decision path.
6. Assess repository impact.
7. Confirm ownership boundaries.
8. Confirm validation requirements.
9. Approve or defer implementation.
10. Validate the outcome.
11. Refresh CONTEXT and Roadmap as required.
12. Close the Objective.

## Governance Outputs

Use the existing work record and link the originating request, applicable Objective, authorization, risk class, validation and outcome. Add separate decision, ADR, roadmap/context update or release evidence only where applicable. Reuse immutable evidence when the affected baseline remains unchanged. Preserve mandatory specialized records.

## Governance Rule

No repository may self-authorize a boundary it does not own.

The Kernel remains the authority for governance orchestration, even when other repositories perform the work.
