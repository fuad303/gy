import { z } from 'zod'
import { phoneSchema } from './login.schema'

export const registerSchema = phoneSchema.extend({
  name: z
    .string()
    .min(2, 'Name must be at least 2 characters')
    .max(50, 'Name must be at most 50 characters')
    .regex(/^[a-zA-Z\u0600-\u06FF\s]+$/, 'Name must contain only letters'),
  role: z.enum(['player', 'club_owner'], {
    message: 'Please select a role',
  }),
})

export type RegisterInput = z.infer<typeof registerSchema>

// Made with Bob
