import type {
  EventEnvelope,
  RetryPolicyMetadata,
  WorkflowIdempotencyMetadata,
  WorkflowTriggerDefinition,
} from '../../integration-events/src/index.js';
import {
  DEFAULT_WORKFLOW_TIMESTAMP,
  DEFAULT_WORKFLOW_VERSION,
  type RegisteredWorkflowDefinition,
  type WorkflowActionReference,
  type WorkflowCompensationMetadata,
  type WorkflowDefinition,
  type WorkflowExecutionContext,
  type WorkflowExecutionMetadata,
  type WorkflowExecutionState,
  type WorkflowPrincipal,
  type WorkflowStepDefinition,
} from './contracts.js';

const deepFreeze = <TValue>(value: TValue): TValue => {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) {
    return value;
  }

  Object.freeze(value);
  for (const nested of Object.values(value as Record<string, unknown>)) {
    if (nested && typeof nested === 'object') {
      deepFreeze(nested);
    }
  }

  return value;
};

const cloneRecord = (value: Readonly<Record<string, unknown>> | undefined): Readonly<Record<string, unknown>> =>
  deepFreeze({ ...(value ?? {}) });

const freezeAction = (action: WorkflowActionReference): WorkflowActionReference =>
  deepFreeze({
    ...action,
    ...(action.metadata ? { metadata: cloneRecord(action.metadata) } : {}),
  });

const freezeCompensation = (
  compensation: WorkflowCompensationMetadata | undefined,
): WorkflowCompensationMetadata | undefined =>
  compensation
    ? deepFreeze({
        action: freezeAction(compensation.action),
        ...(compensation.metadata ? { metadata: cloneRecord(compensation.metadata) } : {}),
      })
    : undefined;

const freezeRetry = (retry: RetryPolicyMetadata | undefined): RetryPolicyMetadata | undefined =>
  retry ? deepFreeze({ ...retry }) : undefined;

const freezeTrigger = (trigger: WorkflowTriggerDefinition): WorkflowTriggerDefinition =>
  deepFreeze({
    ...trigger,
    ...(trigger.filter
      ? {
          filter: deepFreeze({
            ...trigger.filter,
            ...(trigger.filter.metadata ? { metadata: cloneRecord(trigger.filter.metadata) } : {}),
          }),
        }
      : {}),
    ...(trigger.retry ? { retry: deepFreeze({ ...trigger.retry }) } : {}),
    ...(trigger.execution ? { execution: deepFreeze({ ...trigger.execution }) } : {}),
    ...(trigger.idempotency ? { idempotency: deepFreeze({ ...trigger.idempotency }) } : {}),
    metadata: cloneRecord(trigger.metadata),
  });

export const createWorkflowStepDefinition = (step: WorkflowStepDefinition): WorkflowStepDefinition =>
  deepFreeze({
    ...step,
    ...(step.trigger ? { trigger: freezeTrigger(step.trigger) } : {}),
    action: freezeAction(step.action),
    ...(step.retry ? { retry: freezeRetry(step.retry) } : {}),
    ...(step.compensation ? { compensation: freezeCompensation(step.compensation) } : {}),
    ...(step.metadata ? { metadata: cloneRecord(step.metadata) } : {}),
  });

export const createWorkflowDefinition = (definition: WorkflowDefinition): RegisteredWorkflowDefinition =>
  deepFreeze({
    ...definition,
    workflow_version: definition.workflow_version ?? DEFAULT_WORKFLOW_VERSION,
    trigger: freezeTrigger(definition.trigger),
    steps: deepFreeze(definition.steps.map((step) => createWorkflowStepDefinition(step))),
    metadata: cloneRecord(definition.metadata),
  });

export const createWorkflowExecutionMetadata = (input: {
  readonly started_at?: string | undefined;
  readonly updated_at?: string | undefined;
  readonly timeout_ms?: number | undefined;
  readonly retry?: RetryPolicyMetadata | undefined;
  readonly idempotency?: WorkflowIdempotencyMetadata | undefined;
  readonly compensation?: WorkflowCompensationMetadata | undefined;
  readonly transition: WorkflowExecutionMetadata['transition'];
  readonly notes?: Readonly<Record<string, unknown>> | undefined;
}): WorkflowExecutionMetadata =>
  deepFreeze({
    started_at: input.started_at ?? DEFAULT_WORKFLOW_TIMESTAMP,
    updated_at: input.updated_at ?? input.started_at ?? DEFAULT_WORKFLOW_TIMESTAMP,
    ...(input.timeout_ms !== undefined ? { timeout_ms: input.timeout_ms } : {}),
    retry: deepFreeze({
      attempts: 0,
      ...(input.retry?.max_attempts !== undefined ? { max_attempts: input.retry.max_attempts } : {}),
      ...(input.retry?.delay_ms !== undefined ? { delay_ms: input.retry.delay_ms } : {}),
      exponential_backoff: input.retry?.backoff === 'exponential',
    }),
    ...(input.idempotency ? { idempotency: deepFreeze({ ...input.idempotency }) } : {}),
    ...(input.compensation ? { compensation: freezeCompensation(input.compensation) } : {}),
    transition: input.transition,
    ...(input.notes ? { notes: cloneRecord(input.notes) } : {}),
  });

export const createWorkflowExecutionContext = <
  TPayload,
  TEventMetadata extends Record<string, unknown> = Record<string, unknown>,
>(
  input: {
    readonly workflow_instance_id: string;
    readonly workflow_definition: RegisteredWorkflowDefinition;
    readonly principal?: WorkflowPrincipal | undefined;
    readonly event: EventEnvelope<TPayload, TEventMetadata>;
    readonly metadata?: {
      readonly started_at?: string | undefined;
      readonly updated_at?: string | undefined;
      readonly timeout_ms?: number | undefined;
      readonly retry?: RetryPolicyMetadata | undefined;
      readonly idempotency?: WorkflowIdempotencyMetadata | undefined;
      readonly compensation?: WorkflowCompensationMetadata | undefined;
      readonly transition?: WorkflowExecutionMetadata['transition'] | undefined;
      readonly notes?: Readonly<Record<string, unknown>> | undefined;
    } | undefined;
  },
): WorkflowExecutionContext<TPayload, TEventMetadata> => {
  const firstStep = input.workflow_definition.steps[0];
  const retry = input.metadata?.retry ?? firstStep?.retry ?? input.workflow_definition.trigger.retry;
  const compensation = input.metadata?.compensation ?? firstStep?.compensation;
  const timeout_ms = input.metadata?.timeout_ms ?? firstStep?.timeout_ms ?? input.workflow_definition.trigger.execution?.timeout_ms;
  const idempotency = input.metadata?.idempotency ?? input.workflow_definition.trigger.idempotency;

  const execution = createWorkflowExecutionMetadata({
    started_at: input.metadata?.started_at,
    updated_at: input.metadata?.updated_at,
    timeout_ms,
    retry,
    idempotency,
    compensation,
    transition: input.metadata?.transition ?? 'start',
    notes: input.metadata?.notes,
  });

  return deepFreeze({
    workflow_instance_id: input.workflow_instance_id,
    workflow_definition_id: input.workflow_definition.workflow_id,
    workflow_version: input.workflow_definition.workflow_version,
    correlation_id: input.event.correlation_id,
    ...(input.event.causation_id ? { causation_id: input.event.causation_id } : {}),
    ...(input.event.tenant ? { tenant: input.event.tenant } : {}),
    ...(input.principal ? { principal: deepFreeze({ ...input.principal }) } : {}),
    event: input.event,
    execution,
  });
};

export const createWorkflowExecutionState = <
  TPayload,
  TEventMetadata extends Record<string, unknown> = Record<string, unknown>,
>(
  input: {
    readonly workflow_definition: RegisteredWorkflowDefinition;
    readonly context: WorkflowExecutionContext<TPayload, TEventMetadata>;
    readonly status: WorkflowExecutionState<TPayload, TEventMetadata>['status'];
    readonly current_step_id?: string | undefined;
    readonly completed_step_ids?: readonly string[] | undefined;
    readonly last_error?: WorkflowExecutionState<TPayload, TEventMetadata>['last_error'];
  },
): WorkflowExecutionState<TPayload, TEventMetadata> =>
  deepFreeze({
    workflow_instance_id: input.context.workflow_instance_id,
    workflow_definition_id: input.workflow_definition.workflow_id,
    workflow_version: input.workflow_definition.workflow_version,
    status: input.status,
    ...(input.current_step_id ? { current_step_id: input.current_step_id } : {}),
    completed_step_ids: deepFreeze([...(input.completed_step_ids ?? [])]),
    context: input.context,
    ...(input.last_error ? { last_error: deepFreeze({ ...input.last_error }) } : {}),
  });
