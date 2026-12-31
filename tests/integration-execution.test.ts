import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { createEventEnvelope, onEvent } from '../packages/integration-events/src/index.ts';
import { createWorkflowDefinition } from '../packages/integration-workflow/src/index.ts';
import {
  createExecutionContext,
  createExecutionInstance,
  createExecutionMetadata,
  createExecutionRegistry,
  createExecutionRuntime,
  DEFAULT_EXECUTION_TIMESTAMP,
  INTEGRATION_EXECUTION_VERSION,
  type ExecutionStatus,
  ExecutionRegistryError,
} from '../packages/integration-execution/src/index.ts';

const createWorkflowDefinitionForExecution = () =>
  createWorkflowDefinition({
    workflow_id: 'execution-sync',
    trigger: onEvent({
      event_type: 'integration.execution.requested',
      metadata: {
        owner: 'host-4.8',
      },
    }),
    steps: [
      {
        step_id: 'prepare',
        action: {
          kind: 'record-state',
          reference: 'execution.prepare',
        },
        next_step_id: 'emit',
      },
      {
        step_id: 'emit',
        action: {
          kind: 'emit-event',
          reference: 'integration.execution.completed',
        },
      },
    ],
    metadata: {
      lane: 'execution',
    },
  });

test('integration-execution exposes frozen version metadata and deterministic defaults', () => {
  assert.equal(INTEGRATION_EXECUTION_VERSION, '1.0.0');
  assert.equal(DEFAULT_EXECUTION_TIMESTAMP, '1970-01-01T00:00:00.000Z');
});

test('execution registry supports duplicate prevention and status discovery', () => {
  const runtime = createExecutionRuntime();
  runtime.workflow_runtime.registry.register(createWorkflowDefinitionForExecution());

  const event = createEventEnvelope({
    event_id: 'evt-exec-1',
    event_type: 'integration.execution.requested',
    source: '@host/integration-mcp',
    subject: 'execution/1',
    payload: {
      request_id: '1',
    },
  });

  const instance = runtime.startExecution({
    execution_instance_id: 'exec-1',
    workflow_id: 'execution-sync',
    workflow_instance_id: 'wf-exec-1',
    event,
  });

  assert.equal(runtime.registry.has('exec-1'), true);
  assert.deepEqual(runtime.registry.listByStatus('running').map((entry) => entry.execution_instance_id), ['exec-1']);

  assert.throws(
    () => runtime.registry.register(instance),
    (error: unknown) =>
      error instanceof ExecutionRegistryError &&
      error.code === 'execution-registry.duplicate-registration' &&
      error.execution_instance_id === 'exec-1',
  );
});

test('execution context propagation carries workflow instance, event, principal, tenant, correlation, and observability metadata', () => {
  const runtime = createExecutionRuntime();
  runtime.workflow_runtime.registry.register(createWorkflowDefinitionForExecution());

  const event = createEventEnvelope({
    event_id: 'evt-exec-2',
    event_type: 'integration.execution.requested',
    source: '@host/integration-mcp',
    subject: 'execution/2',
    correlation_id: 'corr-exec-2',
    causation_id: 'cause-exec-2',
    tenant: 'tenant-exec',
    payload: {
      request_id: '2',
    },
  });
  const workflowState = runtime.workflow_runtime.start({
    workflow_id: 'execution-sync',
    workflow_instance_id: 'wf-exec-2',
    event,
    principal: {
      id: 'svc-execution',
      type: 'service',
    },
  });

  const context = createExecutionContext({
    workflow_state: workflowState,
    principal: workflowState.context.principal,
    observability: {
      trace_id: 'trace-2',
      span_id: 'span-2',
      tags: {
        lane: 'execution',
      },
    },
    metadata: createExecutionMetadata({
      transition: 'create',
    }),
  });

  assert.deepEqual(context, {
    workflow_instance_id: 'wf-exec-2',
    workflow_definition_id: 'execution-sync',
    workflow_version: '1.0.0',
    event,
    principal: {
      id: 'svc-execution',
      type: 'service',
    },
    tenant: 'tenant-exec',
    correlation_id: 'corr-exec-2',
    causation_id: 'cause-exec-2',
    execution: {
      created_at: '1970-01-01T00:00:00.000Z',
      updated_at: '1970-01-01T00:00:00.000Z',
      transition: 'create',
    },
    observability: {
      trace_id: 'trace-2',
      span_id: 'span-2',
      tags: {
        lane: 'execution',
      },
    },
  });
});

test('execution runtime models deterministic lifecycle transitions and dispatch coordination', () => {
  const runtime = createExecutionRuntime();
  runtime.workflow_runtime.registry.register(createWorkflowDefinitionForExecution());

  const event = createEventEnvelope({
    event_id: 'evt-exec-3',
    event_type: 'integration.execution.requested',
    source: '@host/integration-mcp',
    subject: 'execution/3',
    payload: {
      request_id: '3',
    },
  });

  const started = runtime.startExecution({
    execution_instance_id: 'exec-3',
    workflow_id: 'execution-sync',
    workflow_instance_id: 'wf-exec-3',
    event,
    started_at: '2026-06-29T11:00:00.000Z',
  });

  assert.equal(started.status, 'running');
  assert.equal(started.workflow_state.current_step_id, 'prepare');

  const workflowToEvent = runtime.dispatchEvent({
    instance: started,
    dispatch_id: 'dispatch-1',
    kind: 'workflow-to-event',
    source: 'execution-sync:prepare',
    target: 'integration.execution.completed',
    dispatched_at: '2026-06-29T11:01:00.000Z',
  });
  assert.equal(workflowToEvent.status, 'waiting');
  assert.deepEqual(workflowToEvent.dispatches.map((dispatch) => dispatch.kind), ['workflow-to-event']);

  const inboundEvent = createEventEnvelope({
    event_id: 'evt-exec-4',
    event_type: 'integration.execution.requested',
    source: '@host/integration-mcp',
    subject: 'execution/3/resume',
    payload: {
      request_id: '3',
    },
  });
  const eventToWorkflow = runtime.dispatchEvent({
    instance: workflowToEvent,
    dispatch_id: 'dispatch-2',
    kind: 'event-to-workflow',
    source: 'integration.execution.requested',
    target: 'execution-sync',
    event: inboundEvent,
    dispatched_at: '2026-06-29T11:02:00.000Z',
  });
  assert.equal(eventToWorkflow.status, 'ready');
  assert.equal(eventToWorkflow.context.event.event_id, 'evt-exec-4');

  const continued = runtime.continueExecution({
    instance: eventToWorkflow,
    continued_at: '2026-06-29T11:03:00.000Z',
  });
  assert.equal(continued.status, 'running');
  assert.equal(continued.workflow_state.current_step_id, 'emit');

  const completed = runtime.completeExecution({
    instance: continued,
    completed_at: '2026-06-29T11:04:00.000Z',
  });
  assert.equal(completed.status, 'completed');
  assert.deepEqual(completed.workflow_state.completed_step_ids, ['prepare', 'emit']);

  const cancelled = runtime.cancelExecution({
    instance: started,
    cancelled_at: '2026-06-29T11:05:00.000Z',
  });
  assert.equal(cancelled.status, 'cancelled');

  const failed = runtime.failExecution({
    instance: continued,
    code: 'execution.failed',
    message: 'Execution failed deterministically.',
    failed_at: '2026-06-29T11:06:00.000Z',
  });
  assert.equal(failed.status, 'failed');
  assert.deepEqual(failed.last_error, {
    code: 'execution.failed',
    message: 'Execution failed deterministically.',
  });
});

test('execution instances remain immutable across modeled status snapshots', () => {
  const runtime = createExecutionRuntime();
  runtime.workflow_runtime.registry.register(createWorkflowDefinitionForExecution());

  const event = createEventEnvelope({
    event_id: 'evt-exec-5',
    event_type: 'integration.execution.requested',
    source: '@host/integration-mcp',
    subject: 'execution/5',
    payload: {
      request_id: '5',
    },
  });
  const workflowState = runtime.workflow_runtime.start({
    workflow_id: 'execution-sync',
    workflow_instance_id: 'wf-exec-5',
    event,
  });

  const makeInstance = (status: ExecutionStatus) =>
    createExecutionInstance({
      execution_instance_id: `exec-${status}`,
      status,
      context: createExecutionContext({
        workflow_state: workflowState,
        metadata: createExecutionMetadata({
          transition: 'create',
        }),
      }),
      workflow_state: workflowState,
    });

  const created = makeInstance('created');
  const ready = makeInstance('ready');
  const waiting = makeInstance('waiting');

  assert.equal(Object.isFrozen(created), true);
  assert.equal(Object.isFrozen(ready), true);
  assert.equal(Object.isFrozen(waiting), true);
  assert.throws(() => {
    (created.dispatches as unknown as string[]).push('bad');
  });
});

test('HOST-4.8 keeps integration-execution runtime-neutral above integration-workflow', () => {
  const root = process.cwd();
  const packageJsonPath = path.join(root, 'packages', 'integration-execution', 'package.json');
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8')) as {
    dependencies?: Record<string, string>;
  };

  assert.deepEqual(Object.keys(packageJson.dependencies ?? {}).sort(), ['@host/integration-workflow']);

  const files = [
    path.join(root, 'packages', 'integration-execution', 'src', 'contracts.ts'),
    path.join(root, 'packages', 'integration-execution', 'src', 'factories.ts'),
    path.join(root, 'packages', 'integration-execution', 'src', 'registry.ts'),
    path.join(root, 'packages', 'integration-execution', 'src', 'runtime.ts'),
  ];

  const bannedTerms = [
    'background worker',
    'durable workflow',
    'queue',
    'scheduler',
    'cron',
    'webhook',
    'message broker',
    'hermes',
  ];

  for (const file of files) {
    const contents = fs.readFileSync(file, 'utf8').toLowerCase();
    for (const term of bannedTerms) {
      assert.equal(contents.includes(term), false, `${path.basename(file)} must not reference ${term}.`);
    }
  }
});
