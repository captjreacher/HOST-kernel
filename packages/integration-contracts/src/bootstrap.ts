import {
  INTEGRATION_BOOTSTRAP_START_SEQUENCE,
  INTEGRATION_BOOTSTRAP_STOP_SEQUENCE,
  INTEGRATION_CONTRACTS_VERSION,
  IntegrationBootstrapError,
  type IntegrationBootstrap,
  type IntegrationBootstrapOptions,
  type IntegrationBootstrapStartResult,
  type IntegrationBootstrapStopResult,
  type IntegrationHealthCatalogue,
  type RegisteredIntegrationRecord,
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

const registrationSorter = (left: RegisteredIntegrationRecord, right: RegisteredIntegrationRecord): number => {
  if (left.startup_order !== right.startup_order) {
    return left.startup_order - right.startup_order;
  }

  return left.id.localeCompare(right.id);
};

class DefaultIntegrationBootstrap implements IntegrationBootstrap {
  readonly version = INTEGRATION_CONTRACTS_VERSION;
  readonly startup = INTEGRATION_BOOTSTRAP_START_SEQUENCE;
  readonly shutdown = INTEGRATION_BOOTSTRAP_STOP_SEQUENCE;
  readonly #runtime;
  readonly #registry;
  readonly #started = new Set<string>();

  constructor(options: IntegrationBootstrapOptions) {
    this.#runtime = options.runtime;
    this.#registry = options.registry;
  }

  async start(): Promise<IntegrationBootstrapStartResult> {
    try {
      await this.#runtime.start();
    } catch (error) {
      throw new IntegrationBootstrapError(
        'runtime.start',
        error instanceof Error ? error.message : 'Runtime startup failed.',
      );
    }

    const startupOrder: string[] = [];
    const registrations = this.#registry.list().slice().sort(registrationSorter);

    try {
      for (const registration of registrations) {
        if (this.#started.has(registration.id)) {
          continue;
        }

        await registration.binding.initialize({
          runtime: this.#runtime,
          configuration: registration.configuration,
          dependencies: registration.dependencies,
        });
        this.#started.add(registration.id);
        startupOrder.push(registration.id);
      }
    } catch (error) {
      await this.#shutdownRegistered(startupOrder.slice().reverse());
      throw new IntegrationBootstrapError(
        'integration.initialize',
        error instanceof Error ? error.message : 'Integration initialization failed.',
        startupOrder[startupOrder.length - 1],
      );
    }

    return freeze({
      runtime_started: true,
      startup_order: [...startupOrder],
      health: await this.health(),
    });
  }

  async stop(): Promise<IntegrationBootstrapStopResult> {
    const shutdownOrder = [...this.#started.values()].reverse();
    await this.#shutdownRegistered(shutdownOrder);

    try {
      await this.#runtime.stop();
    } catch (error) {
      throw new IntegrationBootstrapError(
        'runtime.stop',
        error instanceof Error ? error.message : 'Runtime shutdown failed.',
      );
    }

    return freeze({
      runtime_stopped: true,
      shutdown_order: shutdownOrder,
    });
  }

  health(): Promise<IntegrationHealthCatalogue> {
    return this.#registry.health();
  }

  async #shutdownRegistered(ids: readonly string[]): Promise<void> {
    for (const id of ids) {
      const registration = this.#registry.get(id);
      if (!registration || !this.#started.has(id)) {
        continue;
      }

      try {
        await registration.binding.shutdown();
      } catch (error) {
        throw new IntegrationBootstrapError(
          'integration.shutdown',
          error instanceof Error ? error.message : 'Integration shutdown failed.',
          id,
        );
      } finally {
        this.#started.delete(id);
      }
    }
  }
}

export const createIntegrationBootstrap = (options: IntegrationBootstrapOptions): IntegrationBootstrap =>
  new DefaultIntegrationBootstrap(options);
