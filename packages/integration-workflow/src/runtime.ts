import type { RegisteredWorkflowDefinition } from './contracts.js';
import {
  INTEGRATION_WORKFLOW_VERSION,
  WorkflowRegistryError,
  type WorkflowExecutionState,
  type WorkflowRuntime,
  type WorkflowRuntimeCancelInput,
  type WorkflowRuntimeCompleteInput,
  type WorkflowRuntimeFailInput,
  type WorkflowRuntimeResumeInput,
  type WorkflowRuntimeStartInput,
} from './contracts.js';
import {
  createWorkflowExecutionContext,
  createWorkflowExecutionMetadata,
  createWorkflowExecutionState,
} from './factories.js';
import { createWorkflowRegistry } from './registry.js';

const updateState = <
  TPayload,
  TEventMetadata extends Record<string, unknown> = Record<string, unknown>,
>(
  definition: RegisteredWorkflowDefinition,
  state: WorkflowExecutionState<TPayload, TEventMetadata>,
  input: {
    readonly status: WorkflowExecutionState<TPayload, TEventMetadata>['status'];
    readonly transition: WorkflowExecutionState<TPayload, TEventMetadata>['context']['execution']['transition'];
    readonly updated_at?: string | undefined;
    readonly current_step_id?: string | undefined;
    readonly completed_step_ids?: readonly string[] | undefined;
    readonly last_error?: WorkflowExecutionState<TPayload, TEventMetadata>['last_error'];
    readonly notes?: Readonly<Record<string, unknown>> | undefined;
  },
): WorkflowExecutionState<TPayload, TEventMetadata> => {
  const currentStep =
    input.current_step_id !== undefined
      ? definition.steps.find((step) => step.step_id === input.current_step_id)
      : definition.steps.find((step) => step.step_id === state.current_step_id);

  const execution = createWorkflowExecutionMetadata({
    started_at: state.context.execution.started_at,
    updated_at: input.updated_at,
    timeout_ms: currentStep?.timeout_ms ?? state.context.execution.timeout_ms,
    retry: currentStep?.retry,
    idempotency: state.context.execution.idempotency,
    compensation: currentStep?.compensation ?? state.context.execution.compensation,
    transition: input.transition,
    notes: input.notes,
  });

  const context = createWorkflowExecutionContext({
    workflow_instance_id: state.context.workflow_instance_id,
    workflow_definition: definition,
    principal: state.context.principal,
    event: state.context.event,
    metadata: {
      started_at: execution.started_at,
      updated_at: execution.updated_at,
      ...(execution.timeout_ms !== undefined ? { timeout_ms: execution.timeout_ms } : {}),
      ...(execution.idempotency ? { idempotency: execution.idempotency } : {}),
      ...(execution.compensation ? { compensation: execution.compensation } : {}),
      transition: execution.transition,
      ...(execution.notes ? { notes: execution.notes } : {}),
    },
  });

  return createWorkflowExecutionState({
    workflow_definition: definition,
    context,
    status: input.status,
    current_step_id: input.current_step_id,
    completed_step_ids: input.completed_step_ids ?? state.completed_step_ids,
    last_error: input.last_error,
  });
};

class DefaultWorkflowRuntime implements WorkflowRuntime {
  readonly version = INTEGRATION_WORKFLOW_VERSION;
  readonly registry = createWorkflowRegistry();

  start<TPayload, TEventMetadata extends Record<string, unknown>>(
    input: WorkflowRuntimeStartInput<TPayload, TEventMetadata>,
  ): WorkflowExecutionState<TPayload, TEventMetadata> {
    const definition = this.#requireDefinition(input.workflow_id);
    const firstStep = definition.steps[0];
    const context = createWorkflowExecutionContext({
      workflow_instance_id: input.workflow_instance_id,
      workflow_definition: definition,
      principal: input.principal,
      event: input.event,
      metadata: {
        ...(input.started_at ? { started_at: input.started_at, updated_at: input.started_at } : {}),
        transition: 'start',
        ...(input.notes ? { notes: input.notes } : {}),
      },
    });

    return createWorkflowExecutionState({
      workflow_definition: definition,
      context,
      status: 'running',
      current_step_id: firstStep?.step_id,
      completed_step_ids: [],
    });
  }

  resume<TPayload, TEventMetadata extends Record<string, unknown>>(
    input: WorkflowRuntimeResumeInput<TPayload, TEventMetadata>,
  ): WorkflowExecutionState<TPayload, TEventMetadata> {
    const definition = this.#requireDefinition(input.state.workflow_definition_id, input.state.workflow_version);
    const completed_step_ids = input.state.current_step_id
      ? [...input.state.completed_step_ids, input.state.current_step_id]
      : [...input.state.completed_step_ids];
    const next_step_id =
      input.next_step_id ??
      definition.steps.find((step) => step.step_id === input.state.current_step_id)?.next_step_id;

    return updateState(definition, input.state, {
      status: next_step_id ? 'running' : 'completed',
      transition: 'resume',
      updated_at: input.resumed_at,
      current_step_id: next_step_id,
      completed_step_ids,
      notes: input.notes,
    });
  }

  complete<TPayload, TEventMetadata extends Record<string, unknown>>(
    input: WorkflowRuntimeCompleteInput<TPayload, TEventMetadata>,
  ): WorkflowExecutionState<TPayload, TEventMetadata> {
    const definition = this.#requireDefinition(input.state.workflow_definition_id, input.state.workflow_version);
    const completed_step_ids = input.state.current_step_id
      ? [...input.state.completed_step_ids, input.state.current_step_id]
      : [...input.state.completed_step_ids];

    return updateState(definition, input.state, {
      status: 'completed',
      transition: 'complete',
      updated_at: input.completed_at,
      completed_step_ids,
      notes: input.notes,
    });
  }

  cancel<TPayload, TEventMetadata extends Record<string, unknown>>(
    input: WorkflowRuntimeCancelInput<TPayload, TEventMetadata>,
  ): WorkflowExecutionState<TPayload, TEventMetadata> {
    const definition = this.#requireDefinition(input.state.workflow_definition_id, input.state.workflow_version);

    return updateState(definition, input.state, {
      status: 'cancelled',
      transition: 'cancel',
      updated_at: input.cancelled_at,
      current_step_id: input.state.current_step_id,
      notes: input.notes,
    });
  }

  fail<TPayload, TEventMetadata extends Record<string, unknown>>(
    input: WorkflowRuntimeFailInput<TPayload, TEventMetadata>,
  ): WorkflowExecutionState<TPayload, TEventMetadata> {
    const definition = this.#requireDefinition(input.state.workflow_definition_id, input.state.workflow_version);

    return updateState(definition, input.state, {
      status: 'failed',
      transition: 'fail',
      updated_at: input.failed_at,
      current_step_id: input.state.current_step_id,
      last_error: {
        code: input.code,
        message: input.message,
      },
      notes: input.notes,
    });
  }

  #requireDefinition(workflow_id: string, workflow_version?: string | undefined): RegisteredWorkflowDefinition {
    const definition = this.registry.get(workflow_id, workflow_version);
    if (!definition) {
      throw new WorkflowRegistryError(
        'workflow-registry.workflow-not-found',
        `Workflow "${workflow_id}" is not registered.`,
        {
          workflow_id,
          workflow_version: workflow_version ?? '1.0.0',
        },
      );
    }

    return definition;
  }
}

export const createWorkflowRuntime = (): WorkflowRuntime => new DefaultWorkflowRuntime();
