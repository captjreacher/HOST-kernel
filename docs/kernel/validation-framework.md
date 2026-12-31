# Validation Framework

## Governance Metadata

| Field | Value |
| --- | --- |
| Originating Objective | OBJ-002 |
| Status | Canonical |
| Version | 1.1 |
| Owner | HOST |
| Last reviewed | 2026-12-31 |
| Constitution | [OBJ-000](../constitution/ecosystem-constitution.md) |
| Related documents | [OBJ-002](operating-model.md), [OBJ-003](../services/registry-service-specification.md), [request-lifecycle](request-lifecycle.md), [objective-allocation](objective-allocation.md), [decision-framework](decision-framework.md), [governance-workflow](governance-workflow.md), [context-refresh](context-refresh.md), [operating-principles](operating-principles.md), [ai-operating-rules](ai-operating-rules.md) |

## Purpose

Validation confirms that completed work satisfies governance, ownership, and traceability requirements before the Objective is closed.

## Validation Requirements

Validation confirms:

- taxonomy compliance
- repository ownership respected
- numbering standards followed
- documentation updated where needed
- CONTEXT refreshed when accepted facts or decisions change
- Roadmap updated when planning impact changes
- traceability complete

## Validation Inputs

- Objective ID
- request record
- decision record
- ADR if applicable
- implementation output
- supporting evidence
- affected repository acknowledgements

## Validation Outputs

- evidence status: PASS, FAIL, NOT RUN or NOT APPLICABLE (with reason)
- remediation notes and separately accepted bounded residual risks
- distinct implementation, technical verification, authorization, deployment/application and operational acceptance statuses
- completion approval or rejection; context refresh trigger where needed

## Closure Rule

No Objective may be closed without validation.

If applicable validation fails or mandatory evidence is missing, the Objective remains open until resolved and revalidated under the binding policy. Scope verification to the changed behavior and affected boundaries per the [risk standard](risk-proportionate-governance.md); no required check is waived by this principle.
