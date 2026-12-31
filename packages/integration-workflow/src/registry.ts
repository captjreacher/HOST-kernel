import {
  DEFAULT_WORKFLOW_VERSION,
  INTEGRATION_WORKFLOW_VERSION,
  WorkflowRegistryError,
  type RegisteredWorkflowDefinition,
  type WorkflowDefinition,
  type WorkflowRegistry,
} from './contracts.js';
import { createWorkflowDefinition } from './factories.js';

const workflowKey = (workflow_id: string, workflow_version: string): string => `${workflow_id}@${workflow_version}`;

class DefaultWorkflowRegistry implements WorkflowRegistry {
  readonly version = INTEGRATION_WORKFLOW_VERSION;
  readonly #definitions = new Map<string, RegisteredWorkflowDefinition>();

  register(definition: WorkflowDefinition): RegisteredWorkflowDefinition {
    const record = createWorkflowDefinition(definition);
    const key = workflowKey(record.workflow_id, record.workflow_version);

    if (this.#definitions.has(key)) {
      throw new WorkflowRegistryError(
        'workflow-registry.duplicate-registration',
        `Workflow "${record.workflow_id}" version "${record.workflow_version}" is already registered.`,
        {
          workflow_id: record.workflow_id,
          workflow_version: record.workflow_version,
        },
      );
    }

    this.#definitions.set(key, record);
    return record;
  }

  get(workflow_id: string, workflow_version = DEFAULT_WORKFLOW_VERSION): RegisteredWorkflowDefinition | undefined {
    return this.#definitions.get(workflowKey(workflow_id, workflow_version));
  }

  has(workflow_id: string, workflow_version = DEFAULT_WORKFLOW_VERSION): boolean {
    return this.#definitions.has(workflowKey(workflow_id, workflow_version));
  }

  list(): readonly RegisteredWorkflowDefinition[] {
    return [...this.#definitions.values()].sort((left, right) =>
      left.workflow_id === right.workflow_id
        ? left.workflow_version.localeCompare(right.workflow_version)
        : left.workflow_id.localeCompare(right.workflow_id),
    );
  }

  listByTrigger(event_type: string): readonly RegisteredWorkflowDefinition[] {
    return this.list().filter((definition) => definition.trigger.event_type === event_type);
  }

  describeMetadata(workflow_id: string, workflow_version = DEFAULT_WORKFLOW_VERSION): Readonly<Record<string, unknown>> | undefined {
    return this.get(workflow_id, workflow_version)?.metadata;
  }
}

export const createWorkflowRegistry = (): WorkflowRegistry => new DefaultWorkflowRegistry();
