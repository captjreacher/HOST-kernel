import type {
  IntegrationConfigurationFailure,
  IntegrationConfigurationResult,
  IntegrationConfigurationSchema,
  IntegrationConfigurationSuccess,
  IntegrationConfigurationValidationIssue,
  IntegrationSecretReference,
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

const cloneRecord = <TValue extends Record<string, unknown>>(value: Partial<TValue> | undefined): Partial<TValue> =>
  ({ ...(value ?? {}) }) as Partial<TValue>;

export const createIntegrationSecretReference = (options: {
  key: string;
  provider?: string | undefined;
  version?: string | undefined;
}): IntegrationSecretReference =>
  freeze({
    kind: 'secret-ref',
    key: options.key,
    ...(options.provider ? { provider: options.provider } : {}),
    ...(options.version ? { version: options.version } : {}),
  });

export const isIntegrationSecretReference = (value: unknown): value is IntegrationSecretReference => {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return candidate.kind === 'secret-ref' && typeof candidate.key === 'string' && candidate.key.length > 0;
};

const success = <TConfig extends Record<string, unknown>>(
  value: Readonly<TConfig>,
  environment?: string | undefined,
): IntegrationConfigurationSuccess<TConfig> =>
  freeze({
    ok: true,
    ...(environment ? { environment } : {}),
    value,
    issues: [] as const,
  });

const failure = (
  issues: readonly IntegrationConfigurationValidationIssue[],
  environment?: string | undefined,
): IntegrationConfigurationFailure =>
  freeze({
    ok: false,
    ...(environment ? { environment } : {}),
    issues: [...issues],
  });

export const resolveIntegrationConfiguration = <TConfig extends Record<string, unknown>>(
  schema: IntegrationConfigurationSchema<TConfig>,
  configuration?: Partial<TConfig> | undefined,
  options?: { environment?: string | undefined },
): IntegrationConfigurationResult<TConfig> => {
  const environment = options?.environment;
  const overlay = environment ? schema.overlays?.find((entry) => entry.environment === environment) : undefined;
  const merged = {
    ...cloneRecord<TConfig>(schema.defaults),
    ...cloneRecord<TConfig>(configuration),
    ...cloneRecord<TConfig>(overlay?.values),
  } as TConfig;

  const issues: IntegrationConfigurationValidationIssue[] = [];

  for (const field of schema.required ?? []) {
    const value = merged[field];
    if (value === undefined || value === null || value === '') {
      issues.push({
        code: 'required',
        field: String(field),
        message: `Configuration field "${String(field)}" is required.`,
      });
    }
  }

  for (const field of schema.secret_fields ?? []) {
    const value = merged[field];
    if (value !== undefined && value !== null && !isIntegrationSecretReference(value)) {
      issues.push({
        code: 'invalid-secret-reference',
        field: String(field),
        message: `Configuration field "${String(field)}" must be a secret reference.`,
      });
    }
  }

  if (schema.validate) {
    issues.push(...schema.validate(freeze({ ...merged } as TConfig)));
  }

  if (issues.length > 0) {
    return failure(issues, environment);
  }

  return success<TConfig>(freeze({ ...merged } as TConfig), environment);
};
