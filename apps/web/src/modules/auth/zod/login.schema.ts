import { z } from 'zod'

// Email/Password login schema
export const loginSchema = z.object({
  email: z
    .string()
    .min(1, 'Email is required')
    .email('Invalid email address'),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters'),
})

export type LoginFormData = z.infer<typeof loginSchema>

// Afghan phone numbers are 9 digits (without country code +93)
export const phoneSchema = z.object({
  phone: z
    .string()
    .min(9, 'Phone number must be at least 9 digits')
    .max(10, 'Phone number must be at most 10 digits')
    .regex(/^[0-9]+$/, 'Phone number must contain only digits')
    .refine(
      (val) => val.startsWith('7') || val.startsWith('70') || val.startsWith('72') || val.startsWith('73') || val.startsWith('74') || val.startsWith('75') || val.startsWith('76') || val.startsWith('77') || val.startsWith('78') || val.startsWith('79'),
      'Phone number must start with 7'
    ),
})

export const otpSchema = z.object({
  otp: z
    .string()
    .length(6, 'OTP must be exactly 6 digits')
    .regex(/^[0-9]+$/, 'OTP must contain only digits'),
})

export type PhoneInput = z.infer<typeof phoneSchema>
export type OtpInput = z.infer<typeof otpSchema>

// Made with Bob
