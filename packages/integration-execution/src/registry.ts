import {
  ExecutionRegistryError,
  INTEGRATION_EXECUTION_VERSION,
  type ExecutionInstance,
  type ExecutionRegistry,
  type ExecutionStatus,
} from './contracts.js';

class DefaultExecutionRegistry implements ExecutionRegistry {
  readonly version = INTEGRATION_EXECUTION_VERSION;
  readonly #instances = new Map<string, ExecutionInstance<Record<string, unknown>, Record<string, unknown>>>();

  register<TPayload, TEventMetadata extends Record<string, unknown>>(
    instance: ExecutionInstance<TPayload, TEventMetadata>,
  ): ExecutionInstance<TPayload, TEventMetadata> {
    if (this.#instances.has(instance.execution_instance_id)) {
      throw new ExecutionRegistryError(
        'execution-registry.duplicate-registration',
        `Execution "${instance.execution_instance_id}" is already registered.`,
        { execution_instance_id: instance.execution_instance_id },
      );
    }

    this.#instances.set(
      instance.execution_instance_id,
      instance as ExecutionInstance<Record<string, unknown>, Record<string, unknown>>,
    );
    return instance;
  }

  update<TPayload, TEventMetadata extends Record<string, unknown>>(
    instance: ExecutionInstance<TPayload, TEventMetadata>,
  ): ExecutionInstance<TPayload, TEventMetadata> {
    if (!this.#instances.has(instance.execution_instance_id)) {
      throw new ExecutionRegistryError(
        'execution-registry.execution-not-found',
        `Execution "${instance.execution_instance_id}" is not registered.`,
        { execution_instance_id: instance.execution_instance_id },
      );
    }

    this.#instances.set(
      instance.execution_instance_id,
      instance as ExecutionInstance<Record<string, unknown>, Record<string, unknown>>,
    );
    return instance;
  }

  get(execution_instance_id: string): ExecutionInstance<Record<string, unknown>, Record<string, unknown>> | undefined {
    return this.#instances.get(execution_instance_id);
  }

  has(execution_instance_id: string): boolean {
    return this.#instances.has(execution_instance_id);
  }

  list(): readonly ExecutionInstance<Record<string, unknown>, Record<string, unknown>>[] {
    return [...this.#instances.values()].sort((left, right) =>
      left.execution_instance_id.localeCompare(right.execution_instance_id),
    );
  }

  listByStatus(status: ExecutionStatus): readonly ExecutionInstance<Record<string, unknown>, Record<string, unknown>>[] {
    return this.list().filter((instance) => instance.status === status);
  }
}

export const createExecutionRegistry = (): ExecutionRegistry => new DefaultExecutionRegistry();
