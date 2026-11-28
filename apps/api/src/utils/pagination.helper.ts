// ─────────────────────────────────────────────────────────────────────────────
// PAGINATION HELPERS
//
// Used in notifications feed and chat message history — both are raw SQL
// queries with LIMIT/OFFSET. Centralise clamping here to prevent
// absurdly large page sizes hitting the DB.
// ─────────────────────────────────────────────────────────────────────────────

export interface PaginationParams {
  limit: number;  // always between 1 and MAX_LIMIT (100)
  offset: number; // always >= 0
}

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const MIN_LIMIT = 1;

/**
 * Parses and clamps raw limit/offset query params into safe pagination values.
 *
 * Rules:
 *   - limit defaults to 20 if not provided or invalid
 *   - limit is clamped to 1–100
 *   - offset defaults to 0 if not provided or negative
 *
 * @example
 * const { limit, offset } = parsePagination({ limit: req.query.limit, offset: req.query.offset });
 * // use in raw SQL: LIMIT ${limit} OFFSET ${offset}
 */
export function parsePagination(raw: {
  limit?: number | string | null;
  offset?: number | string | null;
}): PaginationParams {
  const rawLimit = raw.limit !== undefined && raw.limit !== null ? Number(raw.limit) : NaN;
  const rawOffset = raw.offset !== undefined && raw.offset !== null ? Number(raw.offset) : NaN;

  const limit = isNaN(rawLimit) || rawLimit < MIN_LIMIT
    ? DEFAULT_LIMIT
    : Math.min(rawLimit, MAX_LIMIT);

  const offset = isNaN(rawOffset) || rawOffset < 0 ? 0 : Math.floor(rawOffset);

  return { limit, offset };
}
