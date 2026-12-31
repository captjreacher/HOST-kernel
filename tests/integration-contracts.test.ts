import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import {
  createIntegrationRegistry,
  createIntegrationSecretReference,
  DEFAULT_INTEGRATION_HEALTH_TIMESTAMP,
  INTEGRATION_CONTRACTS_VERSION,
  IntegrationRegistryError,
  isIntegrationSecretReference,
  resolveIntegrationConfiguration,
  type IntegrationBinding,
} from '../packages/integration-contracts/src/index.ts';

test('integration-contracts exposes the frozen HOST-4E contract version and configuration defaults', () => {
  const token = createIntegrationSecretReference({
    provider: 'env',
    key: 'HOST_TEST_TOKEN',
    version: '1',
  });

  assert.equal(INTEGRATION_CONTRACTS_VERSION, '1.0.0');
  assert.equal(DEFAULT_INTEGRATION_HEALTH_TIMESTAMP, '1970-01-01T00:00:00.000Z');
  assert.equal(isIntegrationSecretReference(token), true);
  assert.deepEqual(token, {
    kind: 'secret-ref',
    provider: 'env',
    key: 'HOST_TEST_TOKEN',
    version: '1',
  });

  const resolved = resolveIntegrationConfiguration(
    {
      name: 'test',
      version: '1.0.0',
      defaults: {
        enabled: true,
        endpoint: 'https://sandbox.example.com',
      },
      required: ['endpoint', 'token'],
      secret_fields: ['token'],
      overlays: [
        {
          environment: 'production',
          values: {
            endpoint: 'https://api.example.com',
          },
        },
      ],
    },
    {
      token,
    },
    { environment: 'production' },
  );

  assert.equal(resolved.ok, true);
  if (!resolved.ok) {
    assert.fail('resolved configuration should be valid');
  }

  assert.deepEqual(resolved.value, {
    enabled: true,
    endpoint: 'https://api.example.com',
    token,
  });
  assert.equal(Object.isFrozen(resolved.value), true);
});

test('integration-contracts validates required fields and secret references deterministically', () => {
  const invalid = resolveIntegrationConfiguration(
    {
      name: 'invalid',
      version: '1.0.0',
      required: ['token'],
      secret_fields: ['token'],
    },
    {
      token: 'plain-text-token',
    },
  );

  assert.equal(invalid.ok, false);
  if (invalid.ok) {
    assert.fail('invalid configuration should fail validation');
  }

  assert.deepEqual(invalid.issues, [
    {
      code: 'invalid-secret-reference',
      field: 'token',
      message: 'Configuration field "token" must be a secret reference.',
    },
  ]);
});

test('integration registry supports registration, discovery, capabilities, duplicate protection, and health reporting', async () => {
  const registry = createIntegrationRegistry();

  const createBinding = (id: string, category: string, status: 'healthy' | 'degraded'): IntegrationBinding<Record<string, unknown>> => ({
    id,
    category,
    version: '1.0.0',
    startup: { order: category === 'ai' ? 20 : 10 },
    async describeCapabilities() {
      return [
        {
          key: `${id}.execute`,
          name: `${id} execute`,
        },
      ];
    },
    async initialize() {},
    async health() {
      return {
        status,
        checked_at: '2026-06-29T12:00:00.000Z',
        details: {
          integration: id,
        },
      };
    },
    async shutdown() {},
  });

  registry.register({
    binding: createBinding('scheduler', 'automation', 'healthy'),
    configuration: {
      cron: '0 * * * *',
    },
  });

  registry.register({
    binding: createBinding('agent-bridge', 'ai', 'degraded'),
    configuration: {},
  });

  assert.deepEqual(
    registry.list().map((entry) => entry.id),
    ['agent-bridge', 'scheduler'],
  );
  assert.deepEqual(
    registry.findByCategory('automation').map((entry) => entry.id),
    ['scheduler'],
  );

  await assert.rejects(
    async () => {
      registry.register({
        binding: createBinding('scheduler', 'automation', 'healthy'),
        configuration: {},
      });
    },
    (error: unknown) =>
      error instanceof IntegrationRegistryError &&
      error.code === 'integration-registry.duplicate-registration' &&
      error.integration_id === 'scheduler',
  );

  assert.deepEqual(await registry.describeCapabilities('scheduler'), {
    scheduler: [
      {
        key: 'scheduler.execute',
        name: 'scheduler execute',
      },
    ],
  });

  assert.deepEqual(await registry.health(), {
    'agent-bridge': {
      status: 'degraded',
      checked_at: '2026-06-29T12:00:00.000Z',
      details: {
        integration: 'agent-bridge',
      },
    },
    scheduler: {
      status: 'healthy',
      checked_at: '2026-06-29T12:00:00.000Z',
      details: {
        integration: 'scheduler',
      },
    },
  });
});

test('HOST-4E keeps integration-contracts in the integration layer with runtime-composition as its only dependency', () => {
  const root = process.cwd();
  const packageJsonPath = path.join(root, 'packages', 'integration-contracts', 'package.json');
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8')) as {
    dependencies?: Record<string, string>;
  };

  assert.deepEqual(Object.keys(packageJson.dependencies ?? {}).sort(), ['@host/runtime-composition']);

  const files = [
    path.join(root, 'packages', 'integration-contracts', 'src', 'contracts.ts'),
    path.join(root, 'packages', 'integration-contracts', 'src', 'configuration.ts'),
    path.join(root, 'packages', 'integration-contracts', 'src', 'registry.ts'),
    path.join(root, 'packages', 'integration-contracts', 'src', 'bootstrap.ts'),
    path.join(root, 'packages', 'integration-contracts', 'README.md'),
  ];

  const bannedTerms = ['graphql client', 'rest client', 'mcp sdk', 'queue consumer', 'webhook listener', 'oauth', 'jwt'];

  for (const file of files) {
    const contents = fs.readFileSync(file, 'utf8').toLowerCase();
    for (const term of bannedTerms) {
      assert.equal(contents.includes(term), false, `${path.basename(file)} must not reference ${term}.`);
    }
  }
});
