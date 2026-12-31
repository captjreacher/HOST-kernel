import type { RuntimeComposition } from '../../runtime-composition/src/index.js';

export const INTEGRATION_CONTRACTS_VERSION = '1.0.0' as const;

export const INTEGRATION_BOOTSTRAP_START_SEQUENCE = [
  'runtime.start',
  'integration.initialize',
  'integration.health',
] as const;

export const INTEGRATION_BOOTSTRAP_STOP_SEQUENCE = [
  'integration.shutdown',
  'runtime.stop',
] as const;

export const DEFAULT_INTEGRATION_HEALTH_TIMESTAMP = '1970-01-01T00:00:00.000Z' as const;

export type IntegrationHealthStatus = 'healthy' | 'degraded' | 'unhealthy';

export interface IntegrationCapability {
  readonly key: string;
  readonly name?: string | undefined;
  readonly description?: string | undefined;
  readonly attributes?: Readonly<Record<string, unknown>> | undefined;
}

export interface IntegrationHealthReport {
  readonly status: IntegrationHealthStatus;
  readonly checked_at: string;
  readonly details: Readonly<Record<string, unknown>>;
}

export interface IntegrationSecretReference {
  readonly kind: 'secret-ref';
  readonly key: string;
  readonly provider?: string | undefined;
  readonly version?: string | undefined;
}

export type IntegrationConfigurationIssueCode = 'required' | 'invalid-secret-reference' | 'custom';

export interface IntegrationConfigurationValidationIssue {
  readonly code: IntegrationConfigurationIssueCode;
  readonly message: string;
  readonly field?: string | undefined;
}

export interface IntegrationEnvironmentOverlay<TConfig extends Record<string, unknown>> {
  readonly environment: string;
  readonly values: Partial<TConfig>;
}

export interface IntegrationConfigurationSchema<TConfig extends Record<string, unknown>> {
  readonly name: string;
  readonly version: string;
  readonly defaults?: Partial<TConfig> | undefined;
  readonly required?: readonly (keyof TConfig)[] | undefined;
  readonly secret_fields?: readonly (keyof TConfig)[] | undefined;
  readonly overlays?: readonly IntegrationEnvironmentOverlay<TConfig>[] | undefined;
  readonly validate?: ((configuration: Readonly<TConfig>) => readonly IntegrationConfigurationValidationIssue[]) | undefined;
}

export interface IntegrationConfigurationSuccess<TConfig extends Record<string, unknown>> {
  readonly ok: true;
  readonly environment?: string | undefined;
  readonly value: Readonly<TConfig>;
  readonly issues: readonly [];
}

export interface IntegrationConfigurationFailure {
  readonly ok: false;
  readonly environment?: string | undefined;
  readonly issues: readonly IntegrationConfigurationValidationIssue[];
}

export type IntegrationConfigurationResult<TConfig extends Record<string, unknown>> =
  | IntegrationConfigurationSuccess<TConfig>
  | IntegrationConfigurationFailure;

export interface IntegrationInitializationContext<TConfig extends Record<string, unknown>> {
  readonly runtime: RuntimeComposition;
  readonly configuration: Readonly<TConfig>;
  readonly dependencies: Readonly<Record<string, unknown>>;
}

export interface IntegrationBinding<TConfig extends Record<string, unknown> = Record<string, unknown>> {
  readonly id: string;
  readonly category: string;
  readonly version: string;
  readonly startup?: {
    readonly order?: number | undefined;
  } | undefined;
  describeCapabilities(): Promise<readonly IntegrationCapability[]>;
  initialize(context: IntegrationInitializationContext<TConfig>): Promise<void>;
  health(): Promise<IntegrationHealthReport>;
  shutdown(): Promise<void>;
}

export interface IntegrationRegistration<TConfig extends Record<string, unknown> = Record<string, unknown>> {
  readonly binding: IntegrationBinding<TConfig>;
  readonly schema?: IntegrationConfigurationSchema<TConfig> | undefined;
  readonly configuration?: Partial<TConfig> | undefined;
  readonly environment?: string | undefined;
  readonly dependencies?: Readonly<Record<string, unknown>> | undefined;
}

export interface RegisteredIntegration<TConfig extends Record<string, unknown> = Record<string, unknown>> {
  readonly id: string;
  readonly category: string;
  readonly version: string;
  readonly startup_order: number;
  readonly binding: IntegrationBinding<TConfig>;
  readonly schema?: IntegrationConfigurationSchema<TConfig> | undefined;
  readonly configuration: Readonly<TConfig>;
  readonly environment?: string | undefined;
  readonly dependencies: Readonly<Record<string, unknown>>;
}

export type RegisteredIntegrationRecord = RegisteredIntegration<Record<string, unknown>>;

export type IntegrationCapabilityCatalogue = Readonly<Record<string, readonly IntegrationCapability[]>>;
export type IntegrationHealthCatalogue = Readonly<Record<string, IntegrationHealthReport>>;

export interface IntegrationRegistry {
  readonly version: typeof INTEGRATION_CONTRACTS_VERSION;
  register<TConfig extends Record<string, unknown>>(registration: IntegrationRegistration<TConfig>): RegisteredIntegration<TConfig>;
  get(id: string): RegisteredIntegrationRecord | undefined;
  list(): readonly RegisteredIntegrationRecord[];
  findByCategory(category: string): readonly RegisteredIntegrationRecord[];
  describeCapabilities(id?: string): Promise<IntegrationCapabilityCatalogue>;
  health(id?: string): Promise<IntegrationHealthCatalogue>;
}

export type IntegrationRegistryErrorCode =
  | 'integration-registry.duplicate-registration'
  | 'integration-registry.invalid-configuration';

export class IntegrationRegistryError extends Error {
  readonly code: IntegrationRegistryErrorCode;
  readonly integration_id: string;
  readonly issues?: readonly IntegrationConfigurationValidationIssue[] | undefined;

  constructor(
    code: IntegrationRegistryErrorCode,
    message: string,
    options: { integration_id: string; issues?: readonly IntegrationConfigurationValidationIssue[] | undefined },
  ) {
    super(message);
    this.name = 'IntegrationRegistryError';
    this.code = code;
    this.integration_id = options.integration_id;
    this.issues = options.issues;
  }
}

export interface IntegrationBootstrapStartResult {
  readonly runtime_started: boolean;
  readonly startup_order: readonly string[];
  readonly health: IntegrationHealthCatalogue;
}

export interface IntegrationBootstrapStopResult {
  readonly runtime_stopped: boolean;
  readonly shutdown_order: readonly string[];
}

export type IntegrationBootstrapStage = 'runtime.start' | 'integration.initialize' | 'integration.shutdown' | 'runtime.stop';

export class IntegrationBootstrapError extends Error {
  readonly stage: IntegrationBootstrapStage;
  readonly integration_id?: string | undefined;

  constructor(stage: IntegrationBootstrapStage, message: string, integration_id?: string | undefined) {
    super(message);
    this.name = 'IntegrationBootstrapError';
    this.stage = stage;
    this.integration_id = integration_id;
  }
}

export interface IntegrationBootstrapOptions {
  readonly runtime: RuntimeComposition;
  readonly registry: IntegrationRegistry;
}

export interface IntegrationBootstrap {
  readonly version: typeof INTEGRATION_CONTRACTS_VERSION;
  readonly startup: typeof INTEGRATION_BOOTSTRAP_START_SEQUENCE;
  readonly shutdown: typeof INTEGRATION_BOOTSTRAP_STOP_SEQUENCE;
  start(): Promise<IntegrationBootstrapStartResult>;
  stop(): Promise<IntegrationBootstrapStopResult>;
  health(): Promise<IntegrationHealthCatalogue>;
}
