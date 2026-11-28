import { z } from 'zod'

export const registerSchema = z
  .object({
    name: z
      .string()
      .min(2, 'Name must be at least 2 characters')
      .max(50, 'Name must be at most 50 characters')
      .regex(/^[a-zA-Z\u0600-\u06FF\s]+$/, 'Name must contain only letters'),
    email: z
      .string()
      .min(1, 'Email is required')
      .email('Invalid email address'),
    password: z
      .string()
      .min(6, 'Password must be at least 6 characters'),
    role: z.enum(['player', 'club_owner'], {
      message: 'Please select a role',
    }),
  })

export type RegisterInput = z.infer<typeof registerSchema>

// Made with Bob
