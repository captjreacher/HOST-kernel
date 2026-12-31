import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { API_HOST_PROTOCOL_VERSION, type ApiHost, type ApiRequest, type ApiResponse } from '../packages/api-host/src/index.ts';
import { createTransportMetadata } from '../packages/transport-adapter/src/index.ts';
import { REST_TRANSPORT_PROTOCOL } from '../packages/transport-rest/src/index.ts';
import {
  createRestRuntimeHost,
  handleRestRequest,
  REST_RUNTIME_HOST_VERSION,
  type RestRuntimeRequest,
} from '../packages/rest-runtime-host/src/index.ts';

const createRequest = (overrides: Partial<RestRuntimeRequest>): RestRuntimeRequest => ({
  method: 'GET',
  path: '/context',
  metadata: createTransportMetadata({
    protocol: REST_TRANSPORT_PROTOCOL,
    tracing: {
      correlation_id: 'runtime-corr',
      request_id: 'runtime-req',
      trace_id: 'runtime-trace',
      span_id: 'runtime-span',
      timestamp: '2026-06-29T12:00:00.000Z',
    },
  }),
  ...overrides,
});

test('rest-runtime-host exposes the frozen HOST-3.7 runtime host version', () => {
  assert.equal(REST_RUNTIME_HOST_VERSION, '1.0.0');
});

test('rest-runtime-host composes transport-rest with an injected api-host for request handling', async () => {
  const handledRequests: ApiRequest[] = [];
  const apiHost: ApiHost = {
    handle: async (request) => {
      handledRequests.push(request);
      return {
        success: true,
        result: { key: 'context/runtime/1' },
        metadata: {
          operation: 'context.retrieve',
          resource: 'context',
          correlation_id: request.correlation_id,
          request_id: request.request_id,
          timestamp: request.timestamp,
        },
        diagnostics: { handled_by: '@host/api-host', category: 'success' },
        warnings: [],
        version: API_HOST_PROTOCOL_VERSION,
      };
    },
  };

  const host = createRestRuntimeHost({ apiHost });
  const response = await host.handleRestRequest(
    createRequest({
      method: 'GET',
      path: '/context/context%2Fruntime%2F1',
    }),
  );

  assert.equal(handledRequests.length, 1);
  assert.equal(handledRequests[0]?.operation, 'context.retrieve');
  assert.deepEqual(handledRequests[0]?.payload, { key: 'context/runtime/1' });
  assert.equal(response.success, true);
  assert.equal(response.status.code, 200);
  assert.deepEqual(response.payload, {
    result: { key: 'context/runtime/1' },
    metadata: {
      operation: 'context.retrieve',
      resource: 'context',
      correlation_id: 'runtime-corr',
      request_id: 'runtime-req',
      timestamp: '2026-06-29T12:00:00.000Z',
    },
    diagnostics: { handled_by: '@host/api-host', category: 'success' },
    warnings: [],
    version: API_HOST_PROTOCOL_VERSION,
  });
});

test('rest-runtime-host preserves translation and response mapping through the injected api-host', async () => {
  const apiHost: ApiHost = {
    handle: async (request) =>
      ({
        success: false,
        error: {
          code: 'api.conflict',
          message: `conflict for ${JSON.stringify(request.payload)}`,
        },
        metadata: {
          operation: request.operation as ApiResponse['metadata']['operation'],
          resource: 'context',
          correlation_id: request.correlation_id,
          request_id: request.request_id,
          timestamp: request.timestamp,
        },
        diagnostics: { handled_by: '@host/api-host', category: 'error' },
        warnings: [],
        version: API_HOST_PROTOCOL_VERSION,
      }) satisfies ApiResponse,
  };

  const response = await handleRestRequest(
    createRequest({
      method: 'DELETE',
      path: '/context/context%2Fruntime%2F1',
      query: { expected_version: '7' },
    }),
    { apiHost },
  );

  assert.equal(response.success, false);
  assert.equal(response.status.code, 409);
  assert.deepEqual(response.headers, {
    'content-type': 'application/json',
    'x-correlation-id': 'runtime-corr',
    'x-request-id': 'runtime-req',
  });
});

test('rest-runtime-host returns deterministic not-found responses for unsupported routes', async () => {
  const apiHost: ApiHost = {
    handle: async () => {
      throw new Error('should not be called');
    },
  };

  const host = createRestRuntimeHost({ apiHost });
  const response = await host.handleRestRequest(
    createRequest({
      method: 'GET',
      path: '/unknown',
    }),
  );

  assert.equal(response.success, false);
  assert.equal(response.status.code, 404);
  assert.deepEqual(response.payload, {
    error: {
      code: 'api.not_found',
      message: 'Unsupported REST route.',
    },
    metadata: {
      correlation_id: 'runtime-corr',
      request_id: 'runtime-req',
      timestamp: '2026-06-29T12:00:00.000Z',
    },
    diagnostics: { handled_by: '@host/api-host', category: 'error' },
    warnings: [],
    version: API_HOST_PROTOCOL_VERSION,
  });
});

test('rest-runtime-host returns deterministic internal failures when the injected api-host throws', async () => {
  const apiHost: ApiHost = {
    handle: async () => {
      throw new Error('boom');
    },
  };

  const response = await handleRestRequest(
    createRequest({
      method: 'GET',
      path: '/context',
    }),
    { apiHost },
  );

  assert.equal(response.success, false);
  assert.equal(response.status.code, 500);
  assert.deepEqual(response.payload, {
    error: {
      code: 'api.internal',
      message: 'Unexpected REST runtime host failure.',
    },
    metadata: {
      correlation_id: 'runtime-corr',
      request_id: 'runtime-req',
      timestamp: '2026-06-29T12:00:00.000Z',
    },
    diagnostics: { handled_by: '@host/api-host', category: 'error' },
    warnings: [],
    version: API_HOST_PROTOCOL_VERSION,
  });
});

test('HOST-3.7 keeps rest-runtime-host free of frameworks and direct application/provider construction', () => {
  const root = process.cwd();
  const packageJsonPath = path.join(root, 'packages', 'rest-runtime-host', 'package.json');
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8')) as {
    dependencies?: Record<string, string>;
  };

  assert.deepEqual(Object.keys(packageJson.dependencies ?? {}).sort(), ['@host/api-host', '@host/transport-rest']);

  const files = [
    path.join(root, 'packages', 'rest-runtime-host', 'src', 'contracts.ts'),
    path.join(root, 'packages', 'rest-runtime-host', 'src', 'host.ts'),
    path.join(root, 'packages', 'rest-runtime-host', 'README.md'),
  ];

  const bannedTerms = ['express', 'fastify', 'hono', 'cloudflare worker', 'listen(', 'createServer', 'new contextservice'];

  for (const file of files) {
    const contents = fs.readFileSync(file, 'utf8').toLowerCase();
    for (const term of bannedTerms) {
      assert.equal(contents.includes(term), false, `${path.basename(file)} must not reference ${term}.`);
    }
  }
});
