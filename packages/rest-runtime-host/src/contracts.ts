import type { ApiHost } from '../../api-host/src/index.js';
import type { RestHeaderMap, RestQueryMap, RestTransportAdapter, RestTransportRequest, RestTransportResponse } from '../../transport-rest/src/index.js';

export const REST_RUNTIME_HOST_VERSION = '1.0.0' as const;

export interface RestRuntimeRequest {
  readonly method: RestTransportRequest['method'];
  readonly path: string;
  readonly headers?: RestHeaderMap | undefined;
  readonly query?: RestQueryMap | undefined;
  readonly body?: unknown;
  readonly metadata: RestTransportRequest['metadata'];
}

export interface RestRuntimeResponse extends RestTransportResponse {}

export interface RestRuntimeHostOptions {
  readonly apiHost: ApiHost;
  readonly transport?: RestTransportAdapter | undefined;
}

export interface RestRuntimeHost {
  readonly version: typeof REST_RUNTIME_HOST_VERSION;
  handleRestRequest(request: RestRuntimeRequest): Promise<RestRuntimeResponse>;
}
