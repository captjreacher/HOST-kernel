import type {
  EventEnvelope,
  RetryPolicyMetadata,
  WorkflowIdempotencyMetadata,
  WorkflowTriggerDefinition,
} from '../../integration-events/src/index.js';

export const INTEGRATION_WORKFLOW_VERSION = '1.0.0' as const;
export const DEFAULT_WORKFLOW_VERSION = '1.0.0' as const;
export const DEFAULT_WORKFLOW_TIMESTAMP = '1970-01-01T00:00:00.000Z' as const;

export type WorkflowExecutionStatus = 'idle' | 'running' | 'completed' | 'cancelled' | 'failed';
export type WorkflowStepActionKind = 'emit-event' | 'invoke-integration' | 'record-state' | 'custom';
export type WorkflowExecutionTransition = 'start' | 'resume' | 'complete' | 'cancel' | 'fail';

export interface WorkflowPrincipal {
  readonly id: string;
  readonly type: 'system' | 'service' | 'user';
  readonly name?: string | undefined;
}

export interface WorkflowActionReference {
  readonly kind: WorkflowStepActionKind;
  readonly reference: string;
  readonly metadata?: Readonly<Record<string, unknown>> | undefined;
}

export interface WorkflowCompensationMetadata {
  readonly action: WorkflowActionReference;
  readonly metadata?: Readonly<Record<string, unknown>> | undefined;
}

export interface WorkflowStepDefinition {
  readonly step_id: string;
  readonly trigger?: WorkflowTriggerDefinition | undefined;
  readonly condition?: string | undefined;
  readonly action: WorkflowActionReference;
  readonly next_step_id?: string | undefined;
  readonly timeout_ms?: number | undefined;
  readonly retry?: RetryPolicyMetadata | undefined;
  readonly compensation?: WorkflowCompensationMetadata | undefined;
  readonly metadata?: Readonly<Record<string, unknown>> | undefined;
}

export interface WorkflowDefinition {
  readonly workflow_id: string;
  readonly workflow_version?: string | undefined;
  readonly name?: string | undefined;
  readonly description?: string | undefined;
  readonly trigger: WorkflowTriggerDefinition;
  readonly steps: readonly WorkflowStepDefinition[];
  readonly metadata?: Readonly<Record<string, unknown>> | undefined;
}

export interface RegisteredWorkflowDefinition extends WorkflowDefinition {
  readonly workflow_version: string;
  readonly steps: readonly WorkflowStepDefinition[];
  readonly metadata: Readonly<Record<string, unknown>>;
}

export interface WorkflowExecutionMetadata {
  readonly started_at: string;
  readonly updated_at: string;
  readonly timeout_ms?: number | undefined;
  readonly retry: Readonly<{
    readonly attempts: number;
    readonly max_attempts?: number | undefined;
    readonly delay_ms?: number | undefined;
    readonly exponential_backoff: boolean;
  }>;
  readonly idempotency?: WorkflowIdempotencyMetadata | undefined;
  readonly compensation?: WorkflowCompensationMetadata | undefined;
  readonly transition: WorkflowExecutionTransition;
  readonly notes?: Readonly<Record<string, unknown>> | undefined;
}

export interface WorkflowExecutionContext<TPayload = unknown, TEventMetadata extends Record<string, unknown> = Record<string, unknown>> {
  readonly workflow_instance_id: string;
  readonly workflow_definition_id: string;
  readonly workflow_version: string;
  readonly correlation_id: string;
  readonly causation_id?: string | undefined;
  readonly tenant?: string | undefined;
  readonly principal?: WorkflowPrincipal | undefined;
  readonly event: EventEnvelope<TPayload, TEventMetadata>;
  readonly execution: WorkflowExecutionMetadata;
}

export interface WorkflowExecutionState<TPayload = unknown, TEventMetadata extends Record<string, unknown> = Record<string, unknown>> {
  readonly workflow_instance_id: string;
  readonly workflow_definition_id: string;
  readonly workflow_version: string;
  readonly status: WorkflowExecutionStatus;
  readonly current_step_id?: string | undefined;
  readonly completed_step_ids: readonly string[];
  readonly context: WorkflowExecutionContext<TPayload, TEventMetadata>;
  readonly last_error?: Readonly<{
    readonly code: string;
    readonly message: string;
  }> | undefined;
}

export interface WorkflowRegistry {
  readonly version: typeof INTEGRATION_WORKFLOW_VERSION;
  register(definition: WorkflowDefinition): RegisteredWorkflowDefinition;
  get(workflow_id: string, workflow_version?: string | undefined): RegisteredWorkflowDefinition | undefined;
  has(workflow_id: string, workflow_version?: string | undefined): boolean;
  list(): readonly RegisteredWorkflowDefinition[];
  listByTrigger(event_type: string): readonly RegisteredWorkflowDefinition[];
  describeMetadata(workflow_id: string, workflow_version?: string | undefined): Readonly<Record<string, unknown>> | undefined;
}

export type WorkflowRegistryErrorCode =
  | 'workflow-registry.duplicate-registration'
  | 'workflow-registry.workflow-not-found';

export class WorkflowRegistryError extends Error {
  readonly code: WorkflowRegistryErrorCode;
  readonly workflow_id: string;
  readonly workflow_version: string;

  constructor(code: WorkflowRegistryErrorCode, message: string, options: { workflow_id: string; workflow_version: string }) {
    super(message);
    this.name = 'WorkflowRegistryError';
    this.code = code;
    this.workflow_id = options.workflow_id;
    this.workflow_version = options.workflow_version;
  }
}

export interface WorkflowRuntimeStartInput<
  TPayload = unknown,
  TEventMetadata extends Record<string, unknown> = Record<string, unknown>,
> {
  readonly workflow_id: string;
  readonly workflow_instance_id: string;
  readonly event: EventEnvelope<TPayload, TEventMetadata>;
  readonly principal?: WorkflowPrincipal | undefined;
  readonly started_at?: string | undefined;
  readonly notes?: Readonly<Record<string, unknown>> | undefined;
}

export interface WorkflowRuntimeResumeInput<
  TPayload = unknown,
  TEventMetadata extends Record<string, unknown> = Record<string, unknown>,
> {
  readonly state: WorkflowExecutionState<TPayload, TEventMetadata>;
  readonly next_step_id?: string | undefined;
  readonly resumed_at?: string | undefined;
  readonly notes?: Readonly<Record<string, unknown>> | undefined;
}

export interface WorkflowRuntimeCompleteInput<
  TPayload = unknown,
  TEventMetadata extends Record<string, unknown> = Record<string, unknown>,
> {
  readonly state: WorkflowExecutionState<TPayload, TEventMetadata>;
  readonly completed_at?: string | undefined;
  readonly notes?: Readonly<Record<string, unknown>> | undefined;
}

export interface WorkflowRuntimeCancelInput<
  TPayload = unknown,
  TEventMetadata extends Record<string, unknown> = Record<string, unknown>,
> {
  readonly state: WorkflowExecutionState<TPayload, TEventMetadata>;
  readonly cancelled_at?: string | undefined;
  readonly notes?: Readonly<Record<string, unknown>> | undefined;
}

export interface WorkflowRuntimeFailInput<
  TPayload = unknown,
  TEventMetadata extends Record<string, unknown> = Record<string, unknown>,
> {
  readonly state: WorkflowExecutionState<TPayload, TEventMetadata>;
  readonly code: string;
  readonly message: string;
  readonly failed_at?: string | undefined;
  readonly notes?: Readonly<Record<string, unknown>> | undefined;
}

export interface WorkflowRuntime {
  readonly version: typeof INTEGRATION_WORKFLOW_VERSION;
  readonly registry: WorkflowRegistry;
  start<TPayload, TEventMetadata extends Record<string, unknown>>(
    input: WorkflowRuntimeStartInput<TPayload, TEventMetadata>,
  ): WorkflowExecutionState<TPayload, TEventMetadata>;
  resume<TPayload, TEventMetadata extends Record<string, unknown>>(
    input: WorkflowRuntimeResumeInput<TPayload, TEventMetadata>,
  ): WorkflowExecutionState<TPayload, TEventMetadata>;
  complete<TPayload, TEventMetadata extends Record<string, unknown>>(
    input: WorkflowRuntimeCompleteInput<TPayload, TEventMetadata>,
  ): WorkflowExecutionState<TPayload, TEventMetadata>;
  cancel<TPayload, TEventMetadata extends Record<string, unknown>>(
    input: WorkflowRuntimeCancelInput<TPayload, TEventMetadata>,
  ): WorkflowExecutionState<TPayload, TEventMetadata>;
  fail<TPayload, TEventMetadata extends Record<string, unknown>>(
    input: WorkflowRuntimeFailInput<TPayload, TEventMetadata>,
  ): WorkflowExecutionState<TPayload, TEventMetadata>;
}
