import {
  DEFAULT_EVENT_TIMESTAMP,
  DEFAULT_EVENT_VERSION,
  type EventEnvelope,
  type EventEnvelopeInput,
  type WorkflowTriggerDefinition,
  type WorkflowTriggerFilter,
} from './contracts.js';

const deepFreeze = <TValue>(value: TValue): TValue => {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) {
    return value;
  }

  Object.freeze(value);
  for (const nested of Object.values(value as Record<string, unknown>)) {
    if (nested && typeof nested === 'object') {
      deepFreeze(nested);
    }
  }

  return value;
};

const cloneRecord = (value: Readonly<Record<string, unknown>> | undefined): Readonly<Record<string, unknown>> =>
  deepFreeze({ ...(value ?? {}) });

export const createEventEnvelope = <
  TPayload,
  TMetadata extends Record<string, unknown> = Record<string, unknown>,
>(
  input: EventEnvelopeInput<TPayload, TMetadata>,
): EventEnvelope<TPayload, TMetadata> =>
  deepFreeze({
    event_id: input.event_id,
    event_type: input.event_type,
    event_version: input.event_version ?? DEFAULT_EVENT_VERSION,
    source: input.source,
    subject: input.subject,
    timestamp: input.timestamp ?? DEFAULT_EVENT_TIMESTAMP,
    correlation_id: input.correlation_id ?? input.event_id,
    ...(input.causation_id ? { causation_id: input.causation_id } : {}),
    ...(input.tenant ? { tenant: input.tenant } : {}),
    payload: deepFreeze(input.payload),
    metadata: cloneRecord(input.metadata) as Readonly<TMetadata>,
    lifecycle: deepFreeze({
      stage: 'published' as const,
      published_at: input.timestamp ?? DEFAULT_EVENT_TIMESTAMP,
    }),
  });

export const filter = (definition: WorkflowTriggerFilter): WorkflowTriggerFilter =>
  deepFreeze({
    ...definition,
    ...(definition.metadata ? { metadata: cloneRecord(definition.metadata) } : {}),
  });

export const onEvent = (definition: Omit<WorkflowTriggerDefinition, 'metadata'> & {
  readonly metadata?: Readonly<Record<string, unknown>> | undefined;
}): WorkflowTriggerDefinition =>
  deepFreeze({
    ...definition,
    ...(definition.filter ? { filter: filter(definition.filter) } : {}),
    metadata: cloneRecord(definition.metadata),
  });
