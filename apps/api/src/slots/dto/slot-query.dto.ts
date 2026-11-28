import { IsString, Matches, IsOptional } from 'class-validator';

/**
 * DTO for querying slots by date.
 * Used in GET /clubs/:clubId/slots?date=YYYY-MM-DD
 */
export class SlotQueryDto {
  /**
   * Date in YYYY-MM-DD format.
   * Example: "2026-07-15"
   */
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'date must be in YYYY-MM-DD format',
  })
  date: string;
}

/**
 * DTO for querying slots by date range.
 * Used in GET /clubs/:clubId/slots/range?from=YYYY-MM-DD&to=YYYY-MM-DD
 */
export class SlotRangeQueryDto {
  /**
   * Start date in YYYY-MM-DD format (inclusive).
   * Example: "2026-07-01"
   */
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'from must be in YYYY-MM-DD format',
  })
  from: string;

  /**
   * End date in YYYY-MM-DD format (inclusive).
   * Example: "2026-07-31"
   */
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'to must be in YYYY-MM-DD format',
  })
  to: string;
}

// Made with Bob