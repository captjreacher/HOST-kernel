import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import {
  createEventEnvelope,
  createEventRegistry,
  DEFAULT_EVENT_TIMESTAMP,
  DEFAULT_EVENT_VERSION,
  EVENT_CATEGORY_NAMESPACES,
  EventRegistryError,
  INTEGRATION_EVENTS_VERSION,
  filter,
  onEvent,
} from '../packages/integration-events/src/index.ts';

test('integration-events exposes frozen version metadata and canonical category namespaces', () => {
  assert.equal(INTEGRATION_EVENTS_VERSION, '1.0.0');
  assert.equal(DEFAULT_EVENT_VERSION, '1.0.0');
  assert.equal(DEFAULT_EVENT_TIMESTAMP, '1970-01-01T00:00:00.000Z');
  assert.deepEqual(EVENT_CATEGORY_NAMESPACES, [
    'context',
    'runtime',
    'integration',
    'transport',
    'workflow',
    'system',
  ]);
});

test('event registry supports registration, discovery, schema description, and duplicate protection', () => {
  const registry = createEventRegistry();

  registry.register({
    event_type: 'integration.tool.called',
    category: 'integration',
    description: 'Raised when a tool invocation is requested.',
    payload_schema: {
      type: 'object',
      properties: {
        tool_id: {
          type: 'string',
          required: true,
        },
      },
    },
    capabilities: [
      {
        key: 'integration.tool.called',
        description: 'Dispatches a tool invocation event.',
      },
    ],
  });

  registry.register({
    event_type: 'workflow.trigger.requested',
    event_version: '2.0.0',
    category: 'workflow',
    payload_schema: {
      type: 'object',
      properties: {
        workflow_id: {
          type: 'string',
          required: true,
        },
      },
    },
  });

  assert.equal(registry.has('integration.tool.called'), true);
  assert.deepEqual(
    registry.list().map((entry) => `${entry.event_type}@${entry.event_version}`),
    ['integration.tool.called@1.0.0', 'workflow.trigger.requested@2.0.0'],
  );
  assert.deepEqual(
    registry.listByCategory('workflow').map((entry) => entry.event_type),
    ['workflow.trigger.requested'],
  );
  assert.deepEqual(registry.describePayloadSchema('integration.tool.called'), {
    type: 'object',
    properties: {
      tool_id: {
        type: 'string',
        required: true,
      },
    },
  });
  assert.deepEqual(registry.discoverCapabilities('integration.tool.called'), {
    'integration.tool.called': [
      {
        key: 'integration.tool.called',
        description: 'Dispatches a tool invocation event.',
      },
    ],
  });

  assert.throws(
    () =>
      registry.register({
        event_type: 'integration.tool.called',
        category: 'integration',
        payload_schema: {
          type: 'object',
          properties: {},
        },
      }),
    (error: unknown) =>
      error instanceof EventRegistryError &&
      error.code === 'event-registry.duplicate-registration' &&
      error.event_type === 'integration.tool.called' &&
      error.event_version === '1.0.0',
  );
});

test('published event envelopes are immutable and apply deterministic metadata defaults', () => {
  const event = createEventEnvelope({
    event_id: 'evt-001',
    event_type: 'runtime.started',
    source: '@host/runtime-composition',
    subject: 'runtime/bootstrap',
    payload: {
      runtime_id: 'primary',
    },
  });

  assert.deepEqual(event, {
    event_id: 'evt-001',
    event_type: 'runtime.started',
    event_version: '1.0.0',
    source: '@host/runtime-composition',
    subject: 'runtime/bootstrap',
    timestamp: '1970-01-01T00:00:00.000Z',
    correlation_id: 'evt-001',
    payload: {
      runtime_id: 'primary',
    },
    metadata: {},
    lifecycle: {
      stage: 'published',
      published_at: '1970-01-01T00:00:00.000Z',
    },
  });
  assert.equal(Object.isFrozen(event), true);
  assert.equal(Object.isFrozen(event.payload), true);
  assert.equal(Object.isFrozen(event.metadata), true);
  assert.equal(Object.isFrozen(event.lifecycle), true);

  assert.throws(() => {
    (event.metadata as Record<string, unknown>).tenant = 'example';
  });
  assert.throws(() => {
    (event.payload as { runtime_id: string }).runtime_id = 'secondary';
  });
});

test('workflow trigger primitives preserve deterministic filter, retry, execution, and idempotency metadata', () => {
  const trigger = onEvent({
    event_type: 'workflow.trigger.requested',
    event_version: '2.0.0',
    filter: filter({
      tenant: 'tenant-a',
      subject: 'workflow/customer-sync',
      metadata: {
        region: 'apac',
      },
    }),
    retry: {
      max_attempts: 3,
      backoff: 'exponential',
      delay_ms: 500,
    },
    execution: {
      mode: 'serial',
      timeout_ms: 30_000,
      priority: 10,
    },
    idempotency: {
      key: 'workflow.customer-sync',
      scope: 'workflow',
    },
    metadata: {
      owner: 'host-4.6',
    },
  });

  assert.deepEqual(trigger, {
    event_type: 'workflow.trigger.requested',
    event_version: '2.0.0',
    filter: {
      tenant: 'tenant-a',
      subject: 'workflow/customer-sync',
      metadata: {
        region: 'apac',
      },
    },
    retry: {
      max_attempts: 3,
      backoff: 'exponential',
      delay_ms: 500,
    },
    execution: {
      mode: 'serial',
      timeout_ms: 30_000,
      priority: 10,
    },
    idempotency: {
      key: 'workflow.customer-sync',
      scope: 'workflow',
    },
    metadata: {
      owner: 'host-4.6',
    },
  });
  assert.equal(Object.isFrozen(trigger), true);
  assert.equal(Object.isFrozen(trigger.filter), true);
  assert.equal(Object.isFrozen(trigger.metadata), true);
});

test('HOST-4.6 keeps integration-events runtime-neutral above integration-contracts', () => {
  const root = process.cwd();
  const packageJsonPath = path.join(root, 'packages', 'integration-events', 'package.json');
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8')) as {
    dependencies?: Record<string, string>;
  };

  assert.deepEqual(Object.keys(packageJson.dependencies ?? {}).sort(), ['@host/integration-contracts']);

  const files = [
    path.join(root, 'packages', 'integration-events', 'src', 'contracts.ts'),
    path.join(root, 'packages', 'integration-events', 'src', 'factories.ts'),
    path.join(root, 'packages', 'integration-events', 'src', 'registry.ts'),
  ];

  const bannedTerms = [
    'rabbitmq',
    'kafka',
    'azure service bus',
    'pub/sub',
    'scheduler runtime',
    'workflow engine',
    'webhook listener',
  ];

  for (const file of files) {
    const contents = fs.readFileSync(file, 'utf8').toLowerCase();
    for (const term of bannedTerms) {
      assert.equal(contents.includes(term), false, `${path.basename(file)} must not reference ${term}.`);
    }
  }
});
