/** Drops empty strings/NaN so optional API fields are omitted instead of failing validation. */
export function clean<T extends Record<string, unknown>>(values: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(values).filter(([, v]) => v !== '' && v !== undefined && v !== null && !(typeof v === 'number' && Number.isNaN(v))),
  ) as Partial<T>;
}

/** react-hook-form `valueAsNumber` yields NaN for an empty input; map it to undefined. */
export const optionalNumber = (v: unknown) => (v === '' || v === null || Number.isNaN(v) ? undefined : v);
