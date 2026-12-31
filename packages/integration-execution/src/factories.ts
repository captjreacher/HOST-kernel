import type { EventEnvelope } from '../../integration-events/src/index.js';
import type {
  WorkflowExecutionState,
  WorkflowPrincipal,
} from '../../integration-workflow/src/index.js';
import {
  DEFAULT_EXECUTION_TIMESTAMP,
  type ExecutionContext,
  type ExecutionDispatchRecord,
  type ExecutionInstance,
  type ExecutionMetadata,
  type ExecutionObservabilityMetadata,
  type ExecutionStatus,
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

export const createExecutionObservabilityMetadata = (
  metadata?: ExecutionObservabilityMetadata | undefined,
): ExecutionObservabilityMetadata =>
  deepFreeze({
    ...(metadata?.trace_id ? { trace_id: metadata.trace_id } : {}),
    ...(metadata?.span_id ? { span_id: metadata.span_id } : {}),
    ...(metadata?.tags ? { tags: deepFreeze({ ...metadata.tags }) } : {}),
  });

export const createExecutionMetadata = (input: {
  readonly created_at?: string | undefined;
  readonly updated_at?: string | undefined;
  readonly transition: ExecutionMetadata['transition'];
  readonly notes?: Readonly<Record<string, unknown>> | undefined;
}): ExecutionMetadata =>
  deepFreeze({
    created_at: input.created_at ?? DEFAULT_EXECUTION_TIMESTAMP,
    updated_at: input.updated_at ?? input.created_at ?? DEFAULT_EXECUTION_TIMESTAMP,
    transition: input.transition,
    ...(input.notes ? { notes: cloneRecord(input.notes) } : {}),
  });

export const createExecutionContext = <
  TPayload,
  TEventMetadata extends Record<string, unknown> = Record<string, unknown>,
>(
  input: {
    readonly workflow_state: WorkflowExecutionState<TPayload, TEventMetadata>;
    readonly event?: EventEnvelope<TPayload, TEventMetadata> | undefined;
    readonly principal?: WorkflowPrincipal | undefined;
    readonly observability?: ExecutionObservabilityMetadata | undefined;
    readonly metadata: ExecutionMetadata;
  },
): ExecutionContext<TPayload, TEventMetadata> => {
  const event = input.event ?? input.workflow_state.context.event;

  return deepFreeze({
    workflow_instance_id: input.workflow_state.workflow_instance_id,
    workflow_definition_id: input.workflow_state.workflow_definition_id,
    workflow_version: input.workflow_state.workflow_version,
    event,
    ...(input.principal ? { principal: deepFreeze({ ...input.principal }) } : {}),
    ...(event.tenant ? { tenant: event.tenant } : {}),
    correlation_id: event.correlation_id,
    ...(event.causation_id ? { causation_id: event.causation_id } : {}),
    execution: input.metadata,
    observability: createExecutionObservabilityMetadata(input.observability),
  });
};

export const createExecutionDispatchRecord = (input: {
  readonly dispatch_id: string;
  readonly kind: ExecutionDispatchRecord['kind'];
  readonly source: string;
  readonly target: string;
  readonly dispatched_at?: string | undefined;
  readonly metadata?: Readonly<Record<string, unknown>> | undefined;
}): ExecutionDispatchRecord =>
  deepFreeze({
    dispatch_id: input.dispatch_id,
    kind: input.kind,
    source: input.source,
    target: input.target,
    dispatched_at: input.dispatched_at ?? DEFAULT_EXECUTION_TIMESTAMP,
    metadata: cloneRecord(input.metadata),
  });

export const createExecutionInstance = <
  TPayload,
  TEventMetadata extends Record<string, unknown> = Record<string, unknown>,
>(
  input: {
    readonly execution_instance_id: string;
    readonly status: ExecutionStatus;
    readonly context: ExecutionContext<TPayload, TEventMetadata>;
    readonly workflow_state: WorkflowExecutionState<TPayload, TEventMetadata>;
    readonly dispatches?: readonly ExecutionDispatchRecord[] | undefined;
    readonly last_error?: ExecutionInstance<TPayload, TEventMetadata>['last_error'];
  },
): ExecutionInstance<TPayload, TEventMetadata> =>
  deepFreeze({
    execution_instance_id: input.execution_instance_id,
    status: input.status,
    context: input.context,
    workflow_state: input.workflow_state,
    dispatches: deepFreeze([...(input.dispatches ?? [])]),
    ...(input.last_error ? { last_error: deepFreeze({ ...input.last_error }) } : {}),
  });
