export const CAPACITY_POLICIES = ['INHERIT_EXTERNAL', 'CUSTOM_LIMIT'] as const;
export type CapacityPolicy = typeof CAPACITY_POLICIES[number];
export type CapacityUnit = 'PLAYER' | 'COMPETITOR' | 'UNKNOWN';

export type CapacityResolution = {
  policy: CapacityPolicy;
  externalLimit: number | null;
  externalUnit: CapacityUnit;
  customLimit: number | null;
  effectiveLimit: number | null;
  warning: string | null;
};

export function nullableInteger(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isInteger(number) && number >= 0 ? number : null;
}

export function resolveCompetitionCapacity(input: {
  policy?: CapacityPolicy | null;
  externalLimit?: unknown;
  externalUnit?: CapacityUnit | null;
  customLimit?: unknown;
}): CapacityResolution {
  const policy: CapacityPolicy = input.policy === 'CUSTOM_LIMIT' ? 'CUSTOM_LIMIT' : 'INHERIT_EXTERNAL';
  const externalLimit = nullableInteger(input.externalLimit);
  const customLimit = nullableInteger(input.customLimit);
  const externalUnit = input.externalUnit || 'UNKNOWN';

  if (policy === 'CUSTOM_LIMIT') {
    if (customLimit === null || customLimit < 1) throw new Error('CUSTOM_CAPACITY_REQUIRED');
    if (externalLimit !== null && externalUnit !== 'UNKNOWN' && customLimit > externalLimit) throw new Error('CUSTOM_CAPACITY_EXCEEDS_EXTERNAL');
  }

  const usableExternalLimit = externalLimit !== null && externalUnit !== 'UNKNOWN' ? externalLimit : null;

  return {
    policy,
    externalLimit,
    externalUnit,
    customLimit: policy === 'CUSTOM_LIMIT' ? customLimit : null,
    effectiveLimit: policy === 'CUSTOM_LIMIT' ? customLimit : usableExternalLimit,
    warning: externalLimit === null ? 'El videojuego no informa un cupo externo verificable.' : externalUnit === 'UNKNOWN' ? 'El cupo externo existe, pero su unidad no está confirmada.' : null,
  };
}

export function capacityUnitForModalities(modalities: unknown): CapacityUnit {
  const values = Array.isArray(modalities) ? modalities : [];
  if (values.length === 1 && values[0] === 'INDIVIDUAL') return 'PLAYER';
  if (values.length === 1 && values[0] === 'TEAM') return 'UNKNOWN';
  return 'UNKNOWN';
}
