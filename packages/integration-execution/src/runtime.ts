import {
  createExecutionContext,
  createExecutionDispatchRecord,
  createExecutionInstance,
  createExecutionMetadata,
  createExecutionObservabilityMetadata,
} from './factories.js';
import { createExecutionRegistry } from './registry.js';
import { createWorkflowRuntime } from '../../integration-workflow/src/index.js';
import {
  ExecutionRegistryError,
  INTEGRATION_EXECUTION_VERSION,
  type CompleteExecutionInput,
  type ContinueExecutionInput,
  type DispatchEventInput,
  type ExecutionInstance,
  type ExecutionRuntime,
  type FailExecutionInput,
  type StartExecutionInput,
  type CancelExecutionInput,
} from './contracts.js';

const updateInstance = <
  TPayload,
  TEventMetadata extends Record<string, unknown> = Record<string, unknown>,
>(
  previous: ExecutionInstance<TPayload, TEventMetadata>,
  input: {
    readonly status: ExecutionInstance<TPayload, TEventMetadata>['status'];
    readonly workflow_state?: ExecutionInstance<TPayload, TEventMetadata>['workflow_state'] | undefined;
    readonly event?: ExecutionInstance<TPayload, TEventMetadata>['context']['event'] | undefined;
    readonly dispatches?: readonly ExecutionInstance<TPayload, TEventMetadata>['dispatches'][number][] | undefined;
    readonly updated_at?: string | undefined;
    readonly transition: ExecutionInstance<TPayload, TEventMetadata>['context']['execution']['transition'];
    readonly notes?: Readonly<Record<string, unknown>> | undefined;
    readonly last_error?: ExecutionInstance<TPayload, TEventMetadata>['last_error'];
  },
): ExecutionInstance<TPayload, TEventMetadata> => {
  const workflow_state = input.workflow_state ?? previous.workflow_state;
  const metadata = createExecutionMetadata({
    created_at: previous.context.execution.created_at,
    updated_at: input.updated_at,
    transition: input.transition,
    notes: input.notes,
  });
  const context = createExecutionContext({
    workflow_state,
    event: input.event,
    principal: previous.context.principal,
    observability: previous.context.observability,
    metadata,
  });

  return createExecutionInstance({
    execution_instance_id: previous.execution_instance_id,
    status: input.status,
    context,
    workflow_state,
    dispatches: input.dispatches ?? previous.dispatches,
    last_error: input.last_error,
  });
};

class DefaultExecutionRuntime implements ExecutionRuntime {
  readonly version = INTEGRATION_EXECUTION_VERSION;
  readonly registry = createExecutionRegistry();
  readonly workflow_runtime = createWorkflowRuntime();

  startExecution<TPayload, TEventMetadata extends Record<string, unknown>>(
    input: StartExecutionInput<TPayload, TEventMetadata>,
  ): ExecutionInstance<TPayload, TEventMetadata> {
    if (this.registry.has(input.execution_instance_id)) {
      throw new ExecutionRegistryError(
        'execution-registry.duplicate-registration',
        `Execution "${input.execution_instance_id}" is already registered.`,
        { execution_instance_id: input.execution_instance_id },
      );
    }

    const workflow_state = this.workflow_runtime.start({
      workflow_id: input.workflow_id,
      workflow_instance_id: input.workflow_instance_id,
      event: input.event,
      principal: input.principal,
      started_at: input.started_at,
      notes: input.notes,
    });
    const context = createExecutionContext({
      workflow_state,
      principal: input.principal,
      observability: createExecutionObservabilityMetadata(input.observability),
      metadata: createExecutionMetadata({
        created_at: input.started_at,
        updated_at: input.started_at,
        transition: 'start',
        notes: input.notes,
      }),
    });
    const instance = createExecutionInstance({
      execution_instance_id: input.execution_instance_id,
      status: 'running',
      context,
      workflow_state,
      dispatches: [],
    });

    return this.registry.register(instance);
  }

  continueExecution<TPayload, TEventMetadata extends Record<string, unknown>>(
    input: ContinueExecutionInput<TPayload, TEventMetadata>,
  ): ExecutionInstance<TPayload, TEventMetadata> {
    const workflow_state = this.workflow_runtime.resume({
      state: input.instance.workflow_state,
      next_step_id: input.next_step_id,
      resumed_at: input.continued_at,
      notes: input.notes,
    });
    const instance = updateInstance(input.instance, {
      status: workflow_state.status === 'completed' ? 'completed' : 'running',
      workflow_state,
      updated_at: input.continued_at,
      transition: 'continue',
      notes: input.notes,
    });

    return this.registry.update(instance);
  }

  dispatchEvent<TPayload, TEventMetadata extends Record<string, unknown>>(
    input: DispatchEventInput<TPayload, TEventMetadata>,
  ): ExecutionInstance<TPayload, TEventMetadata> {
    const dispatch = createExecutionDispatchRecord({
      dispatch_id: input.dispatch_id,
      kind: input.kind,
      source: input.source,
      target: input.target,
      dispatched_at: input.dispatched_at,
      metadata: input.metadata,
    });
    const status =
      input.kind === 'event-to-workflow'
        ? 'ready'
        : 'waiting';
    const instance = updateInstance(input.instance, {
      status,
      event: input.event,
      dispatches: [...input.instance.dispatches, dispatch],
      updated_at: input.dispatched_at,
      transition: 'dispatch',
      notes: input.notes,
    });

    return this.registry.update(instance);
  }

  cancelExecution<TPayload, TEventMetadata extends Record<string, unknown>>(
    input: CancelExecutionInput<TPayload, TEventMetadata>,
  ): ExecutionInstance<TPayload, TEventMetadata> {
    const workflow_state = this.workflow_runtime.cancel({
      state: input.instance.workflow_state,
      cancelled_at: input.cancelled_at,
      notes: input.notes,
    });
    const instance = updateInstance(input.instance, {
      status: 'cancelled',
      workflow_state,
      updated_at: input.cancelled_at,
      transition: 'cancel',
      notes: input.notes,
    });

    return this.registry.update(instance);
  }

  failExecution<TPayload, TEventMetadata extends Record<string, unknown>>(
    input: FailExecutionInput<TPayload, TEventMetadata>,
  ): ExecutionInstance<TPayload, TEventMetadata> {
    const workflow_state = this.workflow_runtime.fail({
      state: input.instance.workflow_state,
      code: input.code,
      message: input.message,
      failed_at: input.failed_at,
      notes: input.notes,
    });
    const instance = updateInstance(input.instance, {
      status: 'failed',
      workflow_state,
      updated_at: input.failed_at,
      transition: 'fail',
      notes: input.notes,
      last_error: {
        code: input.code,
        message: input.message,
      },
    });

    return this.registry.update(instance);
  }

  completeExecution<TPayload, TEventMetadata extends Record<string, unknown>>(
    input: CompleteExecutionInput<TPayload, TEventMetadata>,
  ): ExecutionInstance<TPayload, TEventMetadata> {
    const workflow_state = this.workflow_runtime.complete({
      state: input.instance.workflow_state,
      completed_at: input.completed_at,
      notes: input.notes,
    });
    const instance = updateInstance(input.instance, {
      status: 'completed',
      workflow_state,
      updated_at: input.completed_at,
      transition: 'complete',
      notes: input.notes,
    });

    return this.registry.update(instance);
  }
}

export const createExecutionRuntime = (): ExecutionRuntime => new DefaultExecutionRuntime();
