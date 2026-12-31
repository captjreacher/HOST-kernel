import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { createEventEnvelope, onEvent } from '../packages/integration-events/src/index.ts';
import {
  createWorkflowDefinition,
  createWorkflowExecutionContext,
  createWorkflowRegistry,
  createWorkflowRuntime,
  DEFAULT_WORKFLOW_TIMESTAMP,
  DEFAULT_WORKFLOW_VERSION,
  INTEGRATION_WORKFLOW_VERSION,
  WorkflowRegistryError,
} from '../packages/integration-workflow/src/index.ts';

const createRegisteredWorkflow = () =>
  createWorkflowDefinition({
    workflow_id: 'customer-sync',
    name: 'Customer Sync',
    trigger: onEvent({
      event_type: 'integration.customer.updated',
      metadata: {
        owner: 'host-4.7',
      },
      retry: {
        max_attempts: 4,
        backoff: 'exponential',
        delay_ms: 1000,
      },
      execution: {
        mode: 'serial',
        timeout_ms: 60_000,
      },
      idempotency: {
        key: 'customer-sync',
        scope: 'workflow',
      },
    }),
    steps: [
      {
        step_id: 'load-record',
        action: {
          kind: 'record-state',
          reference: 'context.customer.load',
        },
        next_step_id: 'emit-sync',
        timeout_ms: 15_000,
        retry: {
          max_attempts: 2,
          backoff: 'fixed',
          delay_ms: 250,
        },
        metadata: {
          order: 1,
        },
      },
      {
        step_id: 'emit-sync',
        action: {
          kind: 'emit-event',
          reference: 'integration.customer.sync.requested',
        },
        compensation: {
          action: {
            kind: 'emit-event',
            reference: 'integration.customer.sync.cancelled',
          },
          metadata: {
            reason: 'rollback',
          },
        },
        metadata: {
          order: 2,
        },
      },
    ],
    metadata: {
      domain: 'integration',
    },
  });

test('integration-workflow exposes frozen version metadata and deterministic defaults', () => {
  assert.equal(INTEGRATION_WORKFLOW_VERSION, '1.0.0');
  assert.equal(DEFAULT_WORKFLOW_VERSION, '1.0.0');
  assert.equal(DEFAULT_WORKFLOW_TIMESTAMP, '1970-01-01T00:00:00.000Z');
});

test('workflow registry supports registration, trigger discovery, metadata reporting, and duplicate protection', () => {
  const registry = createWorkflowRegistry();
  const definition = createRegisteredWorkflow();

  registry.register(definition);

  assert.equal(registry.has('customer-sync'), true);
  assert.deepEqual(
    registry.list().map((entry) => `${entry.workflow_id}@${entry.workflow_version}`),
    ['customer-sync@1.0.0'],
  );
  assert.deepEqual(
    registry.listByTrigger('integration.customer.updated').map((entry) => entry.workflow_id),
    ['customer-sync'],
  );
  assert.deepEqual(registry.describeMetadata('customer-sync'), {
    domain: 'integration',
  });

  assert.throws(
    () => registry.register(definition),
    (error: unknown) =>
      error instanceof WorkflowRegistryError &&
      error.code === 'workflow-registry.duplicate-registration' &&
      error.workflow_id === 'customer-sync' &&
      error.workflow_version === '1.0.0',
  );
});

test('workflow definitions are immutable once created, including retry and compensation metadata', () => {
  const definition = createRegisteredWorkflow();

  assert.equal(Object.isFrozen(definition), true);
  assert.equal(Object.isFrozen(definition.steps), true);
  assert.equal(Object.isFrozen(definition.steps[0]), true);
  assert.equal(Object.isFrozen(definition.steps[1].compensation), true);
  assert.deepEqual(definition.steps[0].retry, {
    max_attempts: 2,
    backoff: 'fixed',
    delay_ms: 250,
  });
  assert.deepEqual(definition.steps[1].compensation, {
    action: {
      kind: 'emit-event',
      reference: 'integration.customer.sync.cancelled',
    },
    metadata: {
      reason: 'rollback',
    },
  });

  assert.throws(() => {
    (definition.metadata as Record<string, unknown>).domain = 'changed';
  });
});

test('execution context creation carries canonical event identity and deterministic execution metadata', () => {
  const definition = createRegisteredWorkflow();
  const event = createEventEnvelope({
    event_id: 'evt-100',
    event_type: 'integration.customer.updated',
    source: '@host/integration-mcp',
    subject: 'customer/123',
    correlation_id: 'corr-100',
    causation_id: 'cause-100',
    tenant: 'tenant-a',
    payload: {
      customer_id: '123',
    },
  });

  const context = createWorkflowExecutionContext({
    workflow_instance_id: 'wf-100',
    workflow_definition: definition,
    principal: {
      id: 'svc-sync',
      type: 'service',
    },
    event,
  });

  assert.deepEqual(context, {
    workflow_instance_id: 'wf-100',
    workflow_definition_id: 'customer-sync',
    workflow_version: '1.0.0',
    correlation_id: 'corr-100',
    causation_id: 'cause-100',
    tenant: 'tenant-a',
    principal: {
      id: 'svc-sync',
      type: 'service',
    },
    event,
    execution: {
      started_at: '1970-01-01T00:00:00.000Z',
      updated_at: '1970-01-01T00:00:00.000Z',
      timeout_ms: 15000,
      retry: {
        attempts: 0,
        max_attempts: 2,
        delay_ms: 250,
        exponential_backoff: false,
      },
      idempotency: {
        key: 'customer-sync',
        scope: 'workflow',
      },
      transition: 'start',
    },
  });
});

test('workflow runtime models deterministic lifecycle transitions without executing background work', () => {
  const runtime = createWorkflowRuntime();
  runtime.registry.register(createRegisteredWorkflow());

  const event = createEventEnvelope({
    event_id: 'evt-200',
    event_type: 'integration.customer.updated',
    source: '@host/integration-mcp',
    subject: 'customer/456',
    payload: {
      customer_id: '456',
    },
  });

  const started = runtime.start({
    workflow_id: 'customer-sync',
    workflow_instance_id: 'wf-200',
    event,
    started_at: '2026-06-29T10:00:00.000Z',
  });

  assert.equal(started.status, 'running');
  assert.equal(started.current_step_id, 'load-record');
  assert.deepEqual(started.completed_step_ids, []);

  const resumed = runtime.resume({
    state: started,
    resumed_at: '2026-06-29T10:01:00.000Z',
  });

  assert.equal(resumed.status, 'running');
  assert.equal(resumed.current_step_id, 'emit-sync');
  assert.deepEqual(resumed.completed_step_ids, ['load-record']);
  assert.equal(resumed.context.execution.transition, 'resume');
  assert.equal(resumed.context.execution.compensation?.action.reference, 'integration.customer.sync.cancelled');

  const completed = runtime.complete({
    state: resumed,
    completed_at: '2026-06-29T10:02:00.000Z',
  });

  assert.equal(completed.status, 'completed');
  assert.equal(completed.current_step_id, undefined);
  assert.deepEqual(completed.completed_step_ids, ['load-record', 'emit-sync']);
  assert.equal(completed.context.execution.transition, 'complete');

  const cancelled = runtime.cancel({
    state: started,
    cancelled_at: '2026-06-29T10:03:00.000Z',
  });
  assert.equal(cancelled.status, 'cancelled');
  assert.equal(cancelled.context.execution.transition, 'cancel');

  const failed = runtime.fail({
    state: resumed,
    code: 'workflow.step_failed',
    message: 'Step failed deterministically.',
    failed_at: '2026-06-29T10:04:00.000Z',
  });
  assert.equal(failed.status, 'failed');
  assert.deepEqual(failed.last_error, {
    code: 'workflow.step_failed',
    message: 'Step failed deterministically.',
  });
  assert.equal(failed.context.execution.transition, 'fail');
});

test('HOST-4.7 keeps integration-workflow runtime-neutral above integration-events', () => {
  const root = process.cwd();
  const packageJsonPath = path.join(root, 'packages', 'integration-workflow', 'package.json');
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8')) as {
    dependencies?: Record<string, string>;
  };

  assert.deepEqual(Object.keys(packageJson.dependencies ?? {}).sort(), ['@host/integration-events']);

  const files = [
    path.join(root, 'packages', 'integration-workflow', 'src', 'contracts.ts'),
    path.join(root, 'packages', 'integration-workflow', 'src', 'factories.ts'),
    path.join(root, 'packages', 'integration-workflow', 'src', 'registry.ts'),
    path.join(root, 'packages', 'integration-workflow', 'src', 'runtime.ts'),
  ];

  const bannedTerms = [
    'rabbitmq',
    'kafka',
    'azure service bus',
    'pub/sub',
    'cron',
    'background worker',
    'durable execution',
    'hermes',
  ];

  for (const file of files) {
    const contents = fs.readFileSync(file, 'utf8').toLowerCase();
    for (const term of bannedTerms) {
      assert.equal(contents.includes(term), false, `${path.basename(file)} must not reference ${term}.`);
    }
  }
});
