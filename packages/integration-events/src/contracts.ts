import type { IntegrationCapability } from '../../integration-contracts/src/index.js';

export const INTEGRATION_EVENTS_VERSION = '1.0.0' as const;
export const DEFAULT_EVENT_VERSION = '1.0.0' as const;
export const DEFAULT_EVENT_TIMESTAMP = '1970-01-01T00:00:00.000Z' as const;

export const EVENT_CATEGORY_NAMESPACES = [
  'context',
  'runtime',
  'integration',
  'transport',
  'workflow',
  'system',
] as const;

export type EventCategoryNamespace = (typeof EVENT_CATEGORY_NAMESPACES)[number];
export type EventLifecycleStage = 'draft' | 'published' | 'dispatched' | 'observed' | 'completed';
export type RetryBackoffStrategy = 'fixed' | 'exponential' | 'none';
export type WorkflowExecutionMode = 'serial' | 'parallel';

export interface EventEnvelopeInput<TPayload = unknown, TMetadata extends Record<string, unknown> = Record<string, unknown>> {
  readonly event_id: string;
  readonly event_type: string;
  readonly event_version?: string | undefined;
  readonly source: string;
  readonly subject: string;
  readonly timestamp?: string | undefined;
  readonly correlation_id?: string | undefined;
  readonly causation_id?: string | undefined;
  readonly tenant?: string | undefined;
  readonly payload: TPayload;
  readonly metadata?: TMetadata | undefined;
}

export interface EventEnvelope<TPayload = unknown, TMetadata extends Record<string, unknown> = Record<string, unknown>> {
  readonly event_id: string;
  readonly event_type: string;
  readonly event_version: string;
  readonly source: string;
  readonly subject: string;
  readonly timestamp: string;
  readonly correlation_id: string;
  readonly causation_id?: string | undefined;
  readonly tenant?: string | undefined;
  readonly payload: Readonly<TPayload>;
  readonly metadata: Readonly<TMetadata>;
  readonly lifecycle: Readonly<{
    readonly stage: 'published';
    readonly published_at: string;
  }>;
}

export interface EventSchemaFieldDescriptor {
  readonly type: string;
  readonly required?: boolean | undefined;
  readonly description?: string | undefined;
  readonly items?: EventSchemaFieldDescriptor | undefined;
  readonly properties?: Readonly<Record<string, EventSchemaFieldDescriptor>> | undefined;
}

export interface EventPayloadSchemaDescriptor {
  readonly type: 'object';
  readonly description?: string | undefined;
  readonly properties: Readonly<Record<string, EventSchemaFieldDescriptor>>;
}

export interface EventTypeRegistration {
  readonly event_type: string;
  readonly event_version?: string | undefined;
  readonly category: EventCategoryNamespace;
  readonly description?: string | undefined;
  readonly payload_schema: EventPayloadSchemaDescriptor;
  readonly metadata_schema?: EventPayloadSchemaDescriptor | undefined;
  readonly capabilities?: readonly IntegrationCapability[] | undefined;
}

export interface RegisteredEventType extends EventTypeRegistration {
  readonly event_version: string;
  readonly capabilities: readonly IntegrationCapability[];
}

export interface EventRegistry {
  readonly version: typeof INTEGRATION_EVENTS_VERSION;
  register(definition: EventTypeRegistration): RegisteredEventType;
  get(event_type: string, event_version?: string | undefined): RegisteredEventType | undefined;
  has(event_type: string, event_version?: string | undefined): boolean;
  list(): readonly RegisteredEventType[];
  listByCategory(category: EventCategoryNamespace): readonly RegisteredEventType[];
  describePayloadSchema(event_type: string, event_version?: string | undefined): EventPayloadSchemaDescriptor | undefined;
  discoverCapabilities(event_type?: string | undefined): Readonly<Record<string, readonly IntegrationCapability[]>>;
}

export type EventRegistryErrorCode =
  | 'event-registry.duplicate-registration'
  | 'event-registry.event-not-found';

export class EventRegistryError extends Error {
  readonly code: EventRegistryErrorCode;
  readonly event_type: string;
  readonly event_version: string;

  constructor(code: EventRegistryErrorCode, message: string, options: { event_type: string; event_version: string }) {
    super(message);
    this.name = 'EventRegistryError';
    this.code = code;
    this.event_type = options.event_type;
    this.event_version = options.event_version;
  }
}

export type EventSubscriptionHandler<TPayload = unknown, TMetadata extends Record<string, unknown> = Record<string, unknown>> =
  (event: EventEnvelope<TPayload, TMetadata>) => Promise<void> | void;

export interface EventSubscription {
  readonly subscription_id: string;
  readonly event_type: string;
  readonly event_version?: string | undefined;
}

export interface EventPublisher {
  publish<TPayload, TMetadata extends Record<string, unknown>>(
    event: EventEnvelope<TPayload, TMetadata>,
  ): Promise<EventEnvelope<TPayload, TMetadata>>;
}

export interface EventSubscriber {
  subscribe<TPayload, TMetadata extends Record<string, unknown>>(
    event_type: string,
    handler: EventSubscriptionHandler<TPayload, TMetadata>,
    options?: {
      readonly event_version?: string | undefined;
      readonly subscription_id?: string | undefined;
    } | undefined,
  ): Promise<EventSubscription>;
  unsubscribe(subscription_id: string): Promise<void>;
}

export interface RetryPolicyMetadata {
  readonly max_attempts: number;
  readonly backoff: RetryBackoffStrategy;
  readonly delay_ms?: number | undefined;
}

export interface WorkflowExecutionMetadata {
  readonly mode: WorkflowExecutionMode;
  readonly timeout_ms?: number | undefined;
  readonly priority?: number | undefined;
}

export interface WorkflowIdempotencyMetadata {
  readonly key: string;
  readonly scope?: 'event' | 'tenant' | 'workflow' | undefined;
}

export interface WorkflowTriggerFilter {
  readonly tenant?: string | undefined;
  readonly subject?: string | undefined;
  readonly correlation_id?: string | undefined;
  readonly metadata?: Readonly<Record<string, unknown>> | undefined;
}

export interface WorkflowTriggerDefinition {
  readonly event_type: string;
  readonly event_version?: string | undefined;
  readonly filter?: WorkflowTriggerFilter | undefined;
  readonly retry?: RetryPolicyMetadata | undefined;
  readonly execution?: WorkflowExecutionMetadata | undefined;
  readonly idempotency?: WorkflowIdempotencyMetadata | undefined;
  readonly metadata: Readonly<Record<string, unknown>>;
}
