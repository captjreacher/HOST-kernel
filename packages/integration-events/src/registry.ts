import type { IntegrationCapability } from '../../integration-contracts/src/index.js';
import {
  DEFAULT_EVENT_VERSION,
  EventRegistryError,
  INTEGRATION_EVENTS_VERSION,
  type EventCategoryNamespace,
  type EventPayloadSchemaDescriptor,
  type EventRegistry,
  type EventTypeRegistration,
  type RegisteredEventType,
} from './contracts.js';

const freeze = <TValue>(value: TValue): TValue => {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) {
    return value;
  }

  Object.freeze(value);
  for (const nested of Object.values(value as Record<string, unknown>)) {
    if (nested && typeof nested === 'object') {
      freeze(nested);
    }
  }

  return value;
};

const eventKey = (event_type: string, event_version: string): string => `${event_type}@${event_version}`;

class DefaultEventRegistry implements EventRegistry {
  readonly version = INTEGRATION_EVENTS_VERSION;
  readonly #definitions = new Map<string, RegisteredEventType>();

  register(definition: EventTypeRegistration): RegisteredEventType {
    const version = definition.event_version ?? DEFAULT_EVENT_VERSION;
    const key = eventKey(definition.event_type, version);
    if (this.#definitions.has(key)) {
      throw new EventRegistryError(
        'event-registry.duplicate-registration',
        `Event "${definition.event_type}" version "${version}" is already registered.`,
        {
          event_type: definition.event_type,
          event_version: version,
        },
      );
    }

    const record = freeze({
      ...definition,
      event_version: version,
      capabilities: freeze([...(definition.capabilities ?? [])]),
      payload_schema: freeze({
        ...definition.payload_schema,
        properties: freeze({ ...definition.payload_schema.properties }),
      }),
      ...(definition.metadata_schema
        ? {
            metadata_schema: freeze({
              ...definition.metadata_schema,
              properties: freeze({ ...definition.metadata_schema.properties }),
            }),
          }
        : {}),
    }) as RegisteredEventType;

    this.#definitions.set(key, record);
    return record;
  }

  get(event_type: string, event_version = DEFAULT_EVENT_VERSION): RegisteredEventType | undefined {
    return this.#definitions.get(eventKey(event_type, event_version));
  }

  has(event_type: string, event_version = DEFAULT_EVENT_VERSION): boolean {
    return this.#definitions.has(eventKey(event_type, event_version));
  }

  list(): readonly RegisteredEventType[] {
    return [...this.#definitions.values()].sort((left, right) =>
      left.event_type === right.event_type
        ? left.event_version.localeCompare(right.event_version)
        : left.event_type.localeCompare(right.event_type),
    );
  }

  listByCategory(category: EventCategoryNamespace): readonly RegisteredEventType[] {
    return this.list().filter((definition) => definition.category === category);
  }

  describePayloadSchema(event_type: string, event_version = DEFAULT_EVENT_VERSION): EventPayloadSchemaDescriptor | undefined {
    return this.get(event_type, event_version)?.payload_schema;
  }

  discoverCapabilities(event_type?: string | undefined): Readonly<Record<string, readonly IntegrationCapability[]>> {
    const definitions = event_type ? [this.#requireDefinition(event_type)] : this.list();
    const catalogue = Object.fromEntries(definitions.map((definition) => [definition.event_type, definition.capabilities]));
    return freeze(catalogue) as Readonly<Record<string, readonly IntegrationCapability[]>>;
  }

  #requireDefinition(event_type: string): RegisteredEventType {
    const definition = this.list().find((entry) => entry.event_type === event_type);
    if (!definition) {
      throw new EventRegistryError(
        'event-registry.event-not-found',
        `Event "${event_type}" is not registered.`,
        {
          event_type,
          event_version: DEFAULT_EVENT_VERSION,
        },
      );
    }

    return definition;
  }
}

export const createEventRegistry = (): EventRegistry => new DefaultEventRegistry();
