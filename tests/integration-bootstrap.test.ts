import test from 'node:test';
import assert from 'node:assert/strict';
import { createKernel } from '@host/kernel-core';
import { createContextRuntime } from '../packages/context-runtime/src/index.ts';
import { createInMemoryPersistenceProvider } from '../packages/context-persistence/src/index.ts';
import { createRuntimeComposition } from '../packages/runtime-composition/src/index.ts';
import {
  createIntegrationBootstrap,
  createIntegrationRegistry,
  INTEGRATION_BOOTSTRAP_START_SEQUENCE,
  INTEGRATION_BOOTSTRAP_STOP_SEQUENCE,
  type IntegrationBinding,
} from '../packages/integration-contracts/src/index.ts';

const fixedNow = '2026-06-29T14:00:00.000Z';

const createProvider = () =>
  createInMemoryPersistenceProvider({
    runtime: createContextRuntime(createKernel(), {
      now: () => fixedNow,
      version: '1.0.0',
    }),
    now: () => fixedNow,
  });

test('integration bootstrap composes runtime startup, integration initialization, health reporting, and deterministic shutdown', async () => {
  const provider = createProvider();
  const runtime = createRuntimeComposition({ provider });
  const registry = createIntegrationRegistry();
  const lifecycle: string[] = [];

  const createBinding = (id: string, order: number, status: 'healthy' | 'degraded'): IntegrationBinding<Record<string, unknown>> => ({
    id,
    category: 'automation',
    version: '1.0.0',
    startup: { order },
    async describeCapabilities() {
      return [{ key: `${id}.run` }];
    },
    async initialize(context) {
      lifecycle.push(`init:${id}`);
      assert.equal(context.runtime.provider, provider);
    },
    async health() {
      lifecycle.push(`health:${id}`);
      return {
        status,
        checked_at: fixedNow,
        details: {
          integration: id,
        },
      };
    },
    async shutdown() {
      lifecycle.push(`shutdown:${id}`);
    },
  });

  registry.register({
    binding: createBinding('zeta', 20, 'degraded'),
    configuration: { enabled: true },
  });
  registry.register({
    binding: createBinding('alpha', 10, 'healthy'),
    configuration: { enabled: true },
  });
  registry.register({
    binding: createBinding('beta', 10, 'healthy'),
    configuration: { enabled: true },
  });

  const bootstrap = createIntegrationBootstrap({ runtime, registry });

  assert.deepEqual(INTEGRATION_BOOTSTRAP_START_SEQUENCE, [
    'runtime.start',
    'integration.initialize',
    'integration.health',
  ]);
  assert.deepEqual(INTEGRATION_BOOTSTRAP_STOP_SEQUENCE, ['integration.shutdown', 'runtime.stop']);

  const started = await bootstrap.start();
  assert.equal(provider.state, 'connected');
  assert.deepEqual(started.startup_order, ['alpha', 'beta', 'zeta']);
  assert.deepEqual(started.health, {
    alpha: {
      status: 'healthy',
      checked_at: fixedNow,
      details: { integration: 'alpha' },
    },
    beta: {
      status: 'healthy',
      checked_at: fixedNow,
      details: { integration: 'beta' },
    },
    zeta: {
      status: 'degraded',
      checked_at: fixedNow,
      details: { integration: 'zeta' },
    },
  });

  const stopped = await bootstrap.stop();
  assert.equal(provider.state, 'disconnected');
  assert.deepEqual(stopped.shutdown_order, ['zeta', 'beta', 'alpha']);
  assert.deepEqual(lifecycle, [
    'init:alpha',
    'init:beta',
    'init:zeta',
    'health:alpha',
    'health:beta',
    'health:zeta',
    'shutdown:zeta',
    'shutdown:beta',
    'shutdown:alpha',
  ]);
});
