import { z } from 'zod';
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_ENV: z.string().default('local'),
  APP_VERSION: z.string().default('1.0.0'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().default('postgresql://ps_app:change_me_local_pg_password_2026@localhost:5443/propertysphere'),
  REDIS_URL: z.string().default('redis://localhost:6393/0'),
  JWT_ACCESS_SECRET: z.string().min(16).default('replace_with_dev_access_secret_min_32_chars_propertysphere'),
  JWT_REFRESH_SECRET: z.string().min(16).default('replace_with_dev_refresh_secret_min_32_chars_propertysphere'),
  JWT_ACCESS_TTL: z.string().default('30m'),
  JWT_REFRESH_TTL: z.string().default('7d'),
  ANALYTICS_SERVICE_URL: z.string().default('http://localhost:8013'),
  STORAGE_SERVICE_URL: z.string().default('http://localhost:9013'),
  STORAGE_PUBLIC_URL: z.string().default('http://localhost:9013'),
  STORAGE_SIGNING_SECRET: z.string().min(16).default('replace_with_storage_hmac_secret_min_32_chars_dev'),
  PAYMENT_WEBHOOK_SECRET: z.string().default('whsec_sandbox_propertysphere_demo_secret_2026'),
  ESIGN_SANDBOX_SECRET: z.string().default('esign_sandbox_non_binding_secret_2026'),
  ESIGN_ENVIRONMENT: z.string().default('SANDBOX_NON_BINDING'),
  SMTP_HOST: z.string().default('localhost'),
  SMTP_PORT: z.coerce.number().int().default(1035),
  SMTP_FROM: z.string().default('notifications@propertysphere.local'),
  CORS_ORIGIN: z.string().default('http://localhost:3013,http://127.0.0.1:3013'),
  AUTO_MIGRATE: z.string().default('true'),
  AUTO_SEED: z.string().default('true')
});
export const env = envSchema.parse(process.env);
