import type { ApiHost, ApiResponse } from '../../api-host/src/index.js';
import { API_HOST_PROTOCOL_VERSION } from '../../api-host/src/index.js';
import {
  createRestTransportAdapter,
  REST_TRANSPORT_PROTOCOL,
  type RestTransportAdapter,
  type RestTransportRequest,
  type RestTransportResponse,
} from '../../transport-rest/src/index.js';
import type { RestRuntimeHost, RestRuntimeHostOptions, RestRuntimeRequest, RestRuntimeResponse } from './contracts.js';
import { REST_RUNTIME_HOST_VERSION } from './contracts.js';

const freeze = <TValue>(value: TValue): TValue => {
  if (!value || typeof value !== 'object') {
    return value;
  }

  Object.freeze(value);
  for (const nested of Object.values(value as Record<string, unknown>)) {
    if (nested && typeof nested === 'object' && !Object.isFrozen(nested)) {
      freeze(nested);
    }
  }

  return value;
};

const createRuntimeErrorResponse = (
  request: RestRuntimeRequest,
  status: number,
  code: 'api.not_found' | 'api.internal',
  message: string,
): RestRuntimeResponse =>
  freeze({
    payload: freeze({
      error: freeze({
        code,
        message,
      }),
      metadata: freeze({
        correlation_id: request.metadata.tracing.correlation_id,
        request_id: request.metadata.tracing.request_id,
        timestamp: request.metadata.tracing.timestamp,
      }),
      diagnostics: freeze({
        handled_by: '@host/api-host',
        category: 'error',
      }),
      warnings: freeze([] as const),
      version: API_HOST_PROTOCOL_VERSION,
    }),
    metadata: freeze({
      ...request.metadata,
      direction: 'outbound',
    }),
    success: false,
    status: freeze({
      code: status,
      detail: 'error',
    }),
    headers: freeze({
      'content-type': 'application/json',
      'x-correlation-id': request.metadata.tracing.correlation_id,
      'x-request-id': request.metadata.tracing.request_id,
      ...(request.metadata.tracing.trace_id ? { 'x-trace-id': request.metadata.tracing.trace_id } : {}),
      ...(request.metadata.tracing.span_id ? { 'x-span-id': request.metadata.tracing.span_id } : {}),
    }),
  });

class DefaultRestRuntimeHost implements RestRuntimeHost {
  readonly version = REST_RUNTIME_HOST_VERSION;
  readonly #apiHost: ApiHost;
  readonly #transport: RestTransportAdapter;

  constructor(options: RestRuntimeHostOptions) {
    this.#apiHost = options.apiHost;
    this.#transport = options.transport ?? createRestTransportAdapter();
  }

  async handleRestRequest(request: RestRuntimeRequest): Promise<RestRuntimeResponse> {
    const transportRequest: RestTransportRequest = freeze({
      method: request.method,
      path: request.path,
      ...(request.headers ? { headers: request.headers } : {}),
      ...(request.query ? { query: request.query } : {}),
      ...(request.body !== undefined ? { body: request.body } : {}),
      metadata: request.metadata,
    });

    let apiResponse: ApiResponse;
    try {
      const apiRequest = await this.#transport.translateRequest(transportRequest);
      apiResponse = await this.#apiHost.handle(apiRequest);
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('Unsupported REST route:')) {
        return createRuntimeErrorResponse(request, 404, 'api.not_found', 'Unsupported REST route.');
      }

      return createRuntimeErrorResponse(request, 500, 'api.internal', 'Unexpected REST runtime host failure.');
    }

    return this.#transport.translateResponse(apiResponse);
  }
}

export const createRestRuntimeHost = (options: RestRuntimeHostOptions): RestRuntimeHost => new DefaultRestRuntimeHost(options);

export const handleRestRequest = async (
  request: RestRuntimeRequest,
  options: RestRuntimeHostOptions,
): Promise<RestRuntimeResponse> => createRestRuntimeHost(options).handleRestRequest(request);
