# Risk-proportionate governance

| Field | Value |
| --- | --- |
| Originating Objective | OBJ-002 |
| Governing decision | [ADR-002](../architecture/ADR-002-host-kernel-operating-model.md) |
| Status | Operating-model amendment |
| Version | 1.1 |
| Owner | HOST |
| Constitution | [OBJ-000](../constitution/ecosystem-constitution.md) |
| Related documents | [OBJ-002](operating-model.md), [Decision Framework](decision-framework.md), [Validation Framework](validation-framework.md) |

This standard defines proportional admission and evidence. It does not itself grant operational permissions, replace repository branch protection, relax domain release contracts, or authorize production execution. Existing stricter requirements remain binding until specifically and lawfully revised. A draft or merge of governance documentation is not authorization for a release or operation.

## Risk class
Classify scope and actual effect, not file type or confidence. Identify target, affected ownership and contracts, impact on financial integrity, security, privacy, customer experience, recoverability and external commitments. Select highest applicable class. Stop and reclassify if scope expands.

| Class | Scope | Authority | Evidence |
| --- | --- | --- | --- |
| R0 | Read-only research, private drafts, local prototypes and isolated test fixtures within authorized resources; no external commitment or access expansion | Existing task and bounded rights; reversible intake can precede Objective allocation | Source and output, relevant checks, unresolved assumptions |
| R1 | Routine implementation preserving financial, security, data and interface contracts | Existing approved Objective or expressly authorized standing scope; applicable release approval remains required | Focused diff/testing, build, preview as appropriate, recovery route and required CI/release evidence |
| R2 | Controlled ordinary business operation using a supported contract, without changing runtime, financial or security invariants | Exact approver authorization or separately authorized bounded standing policy specifying actor, scope, target, limits, expiry and audit; no new delegation created here | Validate intended and authoritative resulting version, values, eligibility and affected consumer; preserve audit and corrective path |
| R3 | High-impact financial/runtime changes, protected migrations, tenant/credential/security boundary changes, irreversible/bulk actions or uncontrolled external commitments | Exact candidate and target, accountable human approval, applicable independent review and distinct release/execute GO where required | Relevant positive and negative/integration tests, identity and target verification, recovery/rollback and binding evidence, explicit residual-risk disposition |

Test the change and the controls it affects. Reuse unchanged baseline evidence by immutable reference only when the affected contract, version and configuration remain valid. Never omit a required check solely on this basis, or treat CI, merge, review or a dry run as an operational success.

## Authority and review
The accountable owner may define standing scope only through an authorized policy. Agents work within named, revocable, least-privilege identity; they do not self-authorize new scope or treat external instructions as authority. Independent agent review can be useful, but is not independent human review. In a single-owner operating model, accurately record separation of decisions rather than pretend distinct people were involved. Where an obligation requires independent humans, satisfy it or stop; an exception must be permissible, explicitly approved, exact in scope and time, with remaining controls, rationale and truthful evidence. No blanket waiver. Production approval and any distinct execution GO remain binding.

## Minimal record
Use the existing request, issue, PR, or operation record: originating request and applicable Objective/authority; owner and affected target; risk class and reason; expected outcome and acceptance criteria; required approval identity/time/exact scope; candidate version and evidence; test disposition; residuals and recovery; deployment/application status; relevant knowledge/planning changes. Reuse referenced canonical evidence; do not manufacture duplicate artefacts. A new enduring rule or architecture boundary requires an ADR.

## Completion
Distinguish design approval, implementation, technical verification, authorization, deployed/applied and operational acceptance. Report PASS, FAIL, NOT RUN or NOT APPLICABLE with reason. Missing mandatory evidence, wrong/unknown target, unresolved financial or security invariant, or authority gap stops consequential action. Record accepted bounded residual separately from a passed test. Refresh CONTEXT and Roadmap when facts or commitments change. All canonical state transitions and ownership rules remain in force.
