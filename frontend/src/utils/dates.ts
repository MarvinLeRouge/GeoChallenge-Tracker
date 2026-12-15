// src/utils/dates.ts

const HAS_OFFSET = /(Z|[+-]\d{2}:?\d{2})$/;

/**
 * Parses a backend datetime. The backend stores naive UTC datetimes (no tz-aware
 * Mongo client), so a value without offset is read as UTC, not local time.
 * @param iso - ISO 8601 string, with or without offset
 */
export function parseApiDate(iso: string): Date {
  return new Date(HAS_OFFSET.test(iso) ? iso : `${iso}Z`);
}
