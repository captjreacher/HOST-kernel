import type { EventEnvelope } from '../../integration-events/src/index.js';
import type {
  WorkflowExecutionState,
  WorkflowPrincipal,
  WorkflowRuntime,
} from '../../integration-workflow/src/index.js';

export const INTEGRATION_EXECUTION_VERSION = '1.0.0' as const;
export const DEFAULT_EXECUTION_TIMESTAMP = '1970-01-01T00:00:00.000Z' as const;

export type ExecutionStatus = 'created' | 'ready' | 'running' | 'waiting' | 'completed' | 'cancelled' | 'failed';
export type ExecutionTransition = 'create' | 'start' | 'continue' | 'dispatch' | 'cancel' | 'fail' | 'complete';
export type ExecutionDispatchKind = 'workflow-to-workflow' | 'event-to-workflow' | 'workflow-to-event';

export interface ExecutionObservabilityMetadata {
  readonly trace_id?: string | undefined;
  readonly span_id?: string | undefined;
  readonly tags?: Readonly<Record<string, string>> | undefined;
}

export interface ExecutionMetadata {
  readonly created_at: string;
  readonly updated_at: string;
  readonly transition: ExecutionTransition;
  readonly notes?: Readonly<Record<string, unknown>> | undefined;
}

export interface ExecutionContext<TPayload = unknown, TEventMetadata extends Record<string, unknown> = Record<string, unknown>> {
  readonly workflow_instance_id: string;
  readonly workflow_definition_id: string;
  readonly workflow_version: string;
  readonly event: EventEnvelope<TPayload, TEventMetadata>;
  readonly principal?: WorkflowPrincipal | undefined;
  readonly tenant?: string | undefined;
  readonly correlation_id: string;
  readonly causation_id?: string | undefined;
  readonly execution: ExecutionMetadata;
  readonly observability: ExecutionObservabilityMetadata;
}

export interface ExecutionDispatchRecord {
  readonly dispatch_id: string;
  readonly kind: ExecutionDispatchKind;
  readonly source: string;
  readonly target: string;
  readonly dispatched_at: string;
  readonly metadata: Readonly<Record<string, unknown>>;
}

export interface ExecutionInstance<
  TPayload = unknown,
  TEventMetadata extends Record<string, unknown> = Record<string, unknown>,
> {
  readonly execution_instance_id: string;
  readonly status: ExecutionStatus;
  readonly context: ExecutionContext<TPayload, TEventMetadata>;
  readonly workflow_state: WorkflowExecutionState<TPayload, TEventMetadata>;
  readonly dispatches: readonly ExecutionDispatchRecord[];
  readonly last_error?: Readonly<{
    readonly code: string;
    readonly message: string;
  }> | undefined;
}

export interface ExecutionRegistry {
  readonly version: typeof INTEGRATION_EXECUTION_VERSION;
  register<TPayload, TEventMetadata extends Record<string, unknown>>(
    instance: ExecutionInstance<TPayload, TEventMetadata>,
  ): ExecutionInstance<TPayload, TEventMetadata>;
  update<TPayload, TEventMetadata extends Record<string, unknown>>(
    instance: ExecutionInstance<TPayload, TEventMetadata>,
  ): ExecutionInstance<TPayload, TEventMetadata>;
  get(execution_instance_id: string): ExecutionInstance<Record<string, unknown>, Record<string, unknown>> | undefined;
  has(execution_instance_id: string): boolean;
  list(): readonly ExecutionInstance<Record<string, unknown>, Record<string, unknown>>[];
  listByStatus(status: ExecutionStatus): readonly ExecutionInstance<Record<string, unknown>, Record<string, unknown>>[];
}

export type ExecutionRegistryErrorCode =
  | 'execution-registry.duplicate-registration'
  | 'execution-registry.execution-not-found';

export class ExecutionRegistryError extends Error {
  readonly code: ExecutionRegistryErrorCode;
  readonly execution_instance_id: string;

  constructor(code: ExecutionRegistryErrorCode, message: string, options: { execution_instance_id: string }) {
    super(message);
    this.name = 'ExecutionRegistryError';
    this.code = code;
    this.execution_instance_id = options.execution_instance_id;
  }
}

export interface StartExecutionInput<
  TPayload = unknown,
  TEventMetadata extends Record<string, unknown> = Record<string, unknown>,
> {
  readonly execution_instance_id: string;
  readonly workflow_id: string;
  readonly workflow_instance_id: string;
  readonly event: EventEnvelope<TPayload, TEventMetadata>;
  readonly principal?: WorkflowPrincipal | undefined;
  readonly observability?: ExecutionObservabilityMetadata | undefined;
  readonly started_at?: string | undefined;
  readonly notes?: Readonly<Record<string, unknown>> | undefined;
}

export interface ContinueExecutionInput<
  TPayload = unknown,
  TEventMetadata extends Record<string, unknown> = Record<string, unknown>,
> {
  readonly instance: ExecutionInstance<TPayload, TEventMetadata>;
  readonly next_step_id?: string | undefined;
  readonly continued_at?: string | undefined;
  readonly notes?: Readonly<Record<string, unknown>> | undefined;
}

export interface DispatchEventInput<
  TPayload = unknown,
  TEventMetadata extends Record<string, unknown> = Record<string, unknown>,
> {
  readonly instance: ExecutionInstance<TPayload, TEventMetadata>;
  readonly dispatch_id: string;
  readonly kind: ExecutionDispatchKind;
  readonly source: string;
  readonly target: string;
  readonly event?: EventEnvelope<TPayload, TEventMetadata> | undefined;
  readonly dispatched_at?: string | undefined;
  readonly metadata?: Readonly<Record<string, unknown>> | undefined;
  readonly notes?: Readonly<Record<string, unknown>> | undefined;
}

export interface CancelExecutionInput<
  TPayload = unknown,
  TEventMetadata extends Record<string, unknown> = Record<string, unknown>,
> {
  readonly instance: ExecutionInstance<TPayload, TEventMetadata>;
  readonly cancelled_at?: string | undefined;
  readonly notes?: Readonly<Record<string, unknown>> | undefined;
}

export interface FailExecutionInput<
  TPayload = unknown,
  TEventMetadata extends Record<string, unknown> = Record<string, unknown>,
> {
  readonly instance: ExecutionInstance<TPayload, TEventMetadata>;
  readonly code: string;
  readonly message: string;
  readonly failed_at?: string | undefined;
  readonly notes?: Readonly<Record<string, unknown>> | undefined;
}

export interface CompleteExecutionInput<
  TPayload = unknown,
  TEventMetadata extends Record<string, unknown> = Record<string, unknown>,
> {
  readonly instance: ExecutionInstance<TPayload, TEventMetadata>;
  readonly completed_at?: string | undefined;
  readonly notes?: Readonly<Record<string, unknown>> | undefined;
}

export interface ExecutionCoordinator {
  startExecution<TPayload, TEventMetadata extends Record<string, unknown>>(
    input: StartExecutionInput<TPayload, TEventMetadata>,
  ): ExecutionInstance<TPayload, TEventMetadata>;
  continueExecution<TPayload, TEventMetadata extends Record<string, unknown>>(
    input: ContinueExecutionInput<TPayload, TEventMetadata>,
  ): ExecutionInstance<TPayload, TEventMetadata>;
  dispatchEvent<TPayload, TEventMetadata extends Record<string, unknown>>(
    input: DispatchEventInput<TPayload, TEventMetadata>,
  ): ExecutionInstance<TPayload, TEventMetadata>;
  cancelExecution<TPayload, TEventMetadata extends Record<string, unknown>>(
    input: CancelExecutionInput<TPayload, TEventMetadata>,
  ): ExecutionInstance<TPayload, TEventMetadata>;
  failExecution<TPayload, TEventMetadata extends Record<string, unknown>>(
    input: FailExecutionInput<TPayload, TEventMetadata>,
  ): ExecutionInstance<TPayload, TEventMetadata>;
  completeExecution<TPayload, TEventMetadata extends Record<string, unknown>>(
    input: CompleteExecutionInput<TPayload, TEventMetadata>,
  ): ExecutionInstance<TPayload, TEventMetadata>;
}

export interface ExecutionRuntime extends ExecutionCoordinator {
  readonly version: typeof INTEGRATION_EXECUTION_VERSION;
  readonly registry: ExecutionRegistry;
  readonly workflow_runtime: WorkflowRuntime;
}
