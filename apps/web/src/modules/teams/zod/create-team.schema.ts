import { z } from 'zod';

export const createTeamSchema = z.object({
  name: z
    .string()
    .min(1, 'Team name is required')
    .max(60, 'Team name must be 60 characters or less'),
  cityId: z.string().uuid('Please select a city'),
});

export type CreateTeamFormData = z.infer<typeof createTeamSchema>;

// Made with Bob