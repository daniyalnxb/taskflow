import { z } from 'zod';

export const registerSchema = z.object({
  body: z.object({
    name: z
      .string({ required_error: 'Name is required' })
      .min(2, 'Name must be at least 2 characters')
      .max(100, 'Name must be less than 100 characters')
      .trim(),

    email: z
      .string({ required_error: 'Email is required' })
      .email('Invalid email format')
      .toLowerCase() // normalize: "User@EXAMPLE.com" → "user@example.com"
      .trim(),

    password: z
      .string({ required_error: 'Password is required' })
      .min(8, 'Password must be at least 8 characters')
      .max(100, 'Password must be less than 100 characters')
      .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
      .regex(/[0-9]/, 'Password must contain at least one number'),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z
      .string({ required_error: 'Email is required' })
      .email('Invalid email format')
      .toLowerCase()
      .trim(),

    password: z.string({ required_error: 'Password is required' }),
  }),
});

export const refreshSchema = z.object({
  /**
   * Why check cookies here and not body?
   * The refresh token arrives as an httpOnly cookie, not in the
   * request body. Express puts cookies on req.cookies.
   * We validate the whole request object shape — body, params, cookies.
   */
  cookies: z.object({
    refreshToken: z.string({ required_error: 'Refresh token is required' }),
  }),
});

// TypeScript types inferred from the schemas
export type RegisterInput = z.infer<typeof registerSchema>['body'];
export type LoginInput = z.infer<typeof loginSchema>['body'];
