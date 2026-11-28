import { z } from 'zod';

/**
 * Schema for creating a new slot
 * Matches backend CreateSlotDto contract:
 * - date: YYYY-MM-DD format
 * - startHour: 0-23 (slot duration is always 1 hour)
 * - priceAfn: decimal string (e.g., "1200" or "1200.50")
 */
export const createSlotSchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, { message: 'Date must be in YYYY-MM-DD format' }),
  startHour: z
    .number()
    .int({ message: 'Hour must be an integer' })
    .min(0, { message: 'Hour must be between 0 and 23' })
    .max(23, { message: 'Hour must be between 0 and 23' }),
  priceAfn: z
    .string()
    .regex(/^\d+(\.\d{1,2})?$/, { 
      message: 'Price must be a valid decimal (e.g., "1200" or "1200.50")' 
    })
    .refine(
      (val) => {
        const num = parseFloat(val);
        return num >= 100 && num <= 10000;
      },
      { message: 'Price must be between 100 and 10,000 AFN' }
    ),
});

export type CreateSlotFormData = z.infer<typeof createSlotSchema>;

// Made with Bob