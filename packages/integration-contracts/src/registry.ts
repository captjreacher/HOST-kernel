import {
  INTEGRATION_CONTRACTS_VERSION,
  IntegrationRegistryError,
  type IntegrationCapabilityCatalogue,
  type IntegrationHealthCatalogue,
  type IntegrationRegistration,
  type IntegrationRegistry,
  type RegisteredIntegration,
  type RegisteredIntegrationRecord,
} from './contracts.js';
import { resolveIntegrationConfiguration } from './configuration.js';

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

const cloneRecord = (value: Readonly<Record<string, unknown>> | undefined): Readonly<Record<string, unknown>> =>
  freeze({ ...(value ?? {}) });

class DefaultIntegrationRegistry implements IntegrationRegistry {
  readonly version = INTEGRATION_CONTRACTS_VERSION;
  readonly #registrations = new Map<string, RegisteredIntegrationRecord>();

  register<TConfig extends Record<string, unknown>>(registration: IntegrationRegistration<TConfig>): RegisteredIntegration<TConfig> {
    const id = registration.binding.id;
    if (this.#registrations.has(id)) {
      throw new IntegrationRegistryError(
        'integration-registry.duplicate-registration',
        `Integration "${id}" is already registered.`,
        { integration_id: id },
      );
    }

    const resolved = registration.schema
      ? resolveIntegrationConfiguration(registration.schema, registration.configuration, {
          environment: registration.environment,
        })
      : {
          ok: true as const,
          value: freeze({ ...((registration.configuration ?? {}) as TConfig) }),
          issues: [] as const,
        };

    if (!resolved.ok) {
      throw new IntegrationRegistryError(
        'integration-registry.invalid-configuration',
        `Integration "${id}" has invalid configuration.`,
        { integration_id: id, issues: resolved.issues },
      );
    }

    const record = freeze({
      id,
      category: registration.binding.category,
      version: registration.binding.version,
      startup_order: registration.binding.startup?.order ?? 0,
      binding: registration.binding,
      ...(registration.schema ? { schema: registration.schema } : {}),
      configuration: resolved.value,
      ...(registration.environment ? { environment: registration.environment } : {}),
      dependencies: cloneRecord(registration.dependencies),
    }) as RegisteredIntegration<TConfig>;

    this.#registrations.set(id, record as RegisteredIntegrationRecord);
    return record;
  }

  get(id: string): RegisteredIntegrationRecord | undefined {
    return this.#registrations.get(id);
  }

  list(): readonly RegisteredIntegrationRecord[] {
    return [...this.#registrations.values()].sort((left, right) => left.id.localeCompare(right.id));
  }

  findByCategory(category: string): readonly RegisteredIntegrationRecord[] {
    return this.list().filter((registration) => registration.category === category);
  }

  async describeCapabilities(id?: string | undefined): Promise<IntegrationCapabilityCatalogue> {
    const records = id ? [this.#requireRegistration(id)] : this.list();
    const capabilities: Record<string, Awaited<ReturnType<RegisteredIntegrationRecord['binding']['describeCapabilities']>>> = {};

    for (const registration of records) {
      capabilities[registration.id] = freeze([...(await registration.binding.describeCapabilities())]);
    }

    return freeze(capabilities) as IntegrationCapabilityCatalogue;
  }

  async health(id?: string | undefined): Promise<IntegrationHealthCatalogue> {
    const records = id ? [this.#requireRegistration(id)] : this.list();
    const health: Record<string, Awaited<ReturnType<RegisteredIntegrationRecord['binding']['health']>>> = {};

    for (const registration of records) {
      health[registration.id] = freeze({ ...(await registration.binding.health()) });
    }

    return freeze(health) as IntegrationHealthCatalogue;
  }

  #requireRegistration(id: string): RegisteredIntegrationRecord {
    const registration = this.#registrations.get(id);
    if (!registration) {
      throw new IntegrationRegistryError(
        'integration-registry.invalid-configuration',
        `Integration "${id}" is not registered.`,
        { integration_id: id },
      );
    }

    return registration;
  }
}

export const createIntegrationRegistry = (): IntegrationRegistry => new DefaultIntegrationRegistry();
