import { z } from 'zod';
import dotenv from 'dotenv';

// Load .env file BEFORE validation
dotenv.config();

// Define the schema for required environment variables
const envSchema = z.object({
  DATABASE_URL: z.string().url('DATABASE_URL must be a valid URL'),
  PORT: z.coerce.number().default(3001),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  CORS_ORIGIN: z.string().url('CORS_ORIGIN must be a valid URL'),
});

// Parse and validate — this runs when the module is first imported
const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Invalid environment variables:');
  console.error(parsed.error.flatten().fieldErrors);
  // Exit the process — don't start a misconfigured server
  process.exit(1);
}

// Export validated, typed config
export const env = parsed.data;

// TypeScript type for the config
export type Env = z.infer<typeof envSchema>;
