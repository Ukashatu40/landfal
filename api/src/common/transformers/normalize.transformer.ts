import { TransformFnParams } from 'class-transformer';

/** Trims and lower-cases an email so lookups and uniqueness are case-insensitive. */
export const normalizeEmail = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

/** Trims surrounding whitespace from free-text input. */
export const trimString = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim() : value;

/**
 * Parses a boolean from a query string. The global ValidationPipe runs with
 * `enableImplicitConversion`, which turns the string "false" into `true`
 * (`Boolean("false")`) before decorators run — so this reads the raw input.
 * Unrecognised values are passed through so `@IsBoolean()` rejects them.
 */
export const toBoolean = ({ obj, key }: TransformFnParams): unknown => {
  const raw = obj?.[key];
  if (raw === true || raw === 'true' || raw === '1') return true;
  if (raw === false || raw === 'false' || raw === '0') return false;
  return raw;
};
