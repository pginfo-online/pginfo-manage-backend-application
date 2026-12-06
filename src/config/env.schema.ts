import { z } from 'zod';
import { isIP } from 'node:net';

const defaultCorsOrigins = [
  'http://localhost:3000',
  'http://localhost:3001',
  'http://localhost:5000',
  'http://localhost:5173',
  'https://app.pginfo.business',
  'https://api.pginfo.business',
  'https://api.payindia.studio',
  'https://www.pginfo.pro',
  'https://www.pginfo.in',
  'https://pginfo-manage-new-admin-application.vercel.app',
];

/**
 * Application environment schema validated at startup.
 * Every environment variable the app reads MUST be declared here.
 * If a required variable is missing, the application will fail fast
 * with a descriptive error before accepting any traffic.
 */
export const envSchema = z.object({
  // ── Application ──────────────────────────────────────────────
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  LISTEN_HOST: z.string().trim().min(1).default('0.0.0.0'),
  TRUSTED_PROXY_IPS: z
    .string()
    .default('')
    .transform((value) =>
      value
        .split(',')
        .map((ip) => ip.trim())
        .filter(Boolean),
    )
    .pipe(
      z.array(
        z
          .string()
          .refine((ip) => isIP(ip) !== 0, 'Expected a proxy IP address'),
      ),
    ),
  MONGODB_URI: z.string().min(1).optional(),
  GOOGLE_MAPS_API_KEY: z.string().trim().optional().default(''),
  API_PREFIX: z.string().default('api/v1'),
  APP_NAME: z.string().default('pginfo'),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace'])
    .default('info'),

  // ── PostgreSQL ───────────────────────────────────────────────
  DATABASE_URL: z.string().url(),

  // ── Redis ────────────────────────────────────────────────────
  REDIS_URL: z
    .union([
      z.literal(''),
      z
        .string()
        .trim()
        .url()
        .refine((value) => {
          const parsed = new URL(value);
          if (parsed.protocol !== 'redis:' && parsed.protocol !== 'rediss:') {
            return false;
          }
          const pathDb = parsed.pathname.replace(/^\//, '').trim();
          return (
            pathDb === '' || (/^\d+$/.test(pathDb) && Number(pathDb) <= 15)
          );
        }, 'REDIS_URL must use redis:// or rediss:// with an optional DB index 0-15'),
    ])
    .default(''),
  REDIS_HOST: z.string().default('localhost'),
  REDIS_PORT: z.coerce.number().int().positive().default(6379),
  REDIS_PASSWORD: z.string().optional().default(''),
  REDIS_DB: z.coerce.number().int().min(0).max(15).default(0),
  REDIS_TLS_ENABLED: z
    .string()
    .transform((v) => v === 'true')
    .default('false'),

  // ── JWT ──────────────────────────────────────────────────────
  JWT_SECRET: z.string().min(16),
  JWT_ACCESS_EXPIRATION: z.string().default('15m'),
  JWT_REFRESH_SECRET: z.string().min(16),
  JWT_REFRESH_EXPIRATION: z.string().default('7d'),

  // ── Cloudinary ───────────────────────────────────────────────
  CLOUDINARY_CLOUD_NAME: z.string().optional().default(''),
  CLOUDINARY_API_KEY: z.string().optional().default(''),
  CLOUDINARY_API_SECRET: z.string().optional().default(''),

  CASHFREE_KEY_ID: z.string().trim().default(''),
  CASHFREE_KEY_SECRET: z.string().trim().default(''),
  CASHFREE_ENVIRONMENT: z.enum(['', 'sandbox', 'production']).default(''),
  CASHFREE_AUTOPAY_ENABLED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  CASHFREE_AUTOPAY_CHECKOUT_URL: z
    .union([z.literal(''), z.string().url().startsWith('https://')])
    .default(''),
  CASHFREE_WEBHOOK_URL: z
    .union([z.literal(''), z.string().url().startsWith('https://')])
    .default(''),

  CASHFREE_RENT_CHECKOUT_MODE: z.enum(['link', 'order']).default('link'),
  CASHFREE_RENT_CHECKOUT_URL: z
    .union([z.literal(''), z.string().url().startsWith('https://')])
    .default(''),

  // ── Razorpay ─────────────────────────────────────────────────
  RAZORPAY_KEY_ID: z.string().optional().default(''),
  RAZORPAY_KEY_SECRET: z.string().optional().default(''),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional().default(''),
  PAYOUT_BANK_ENCRYPTION_KEY: z
    .union([z.literal(''), z.string().regex(/^[a-fA-F0-9]{64}$/)])
    .default(''),
  PLATFORM_FEE_PAISE: z.coerce.number().int().nonnegative().default(3000), // Platform cut in paise (e.g. ₹30.00 = 3000 paise)

  // ── Email (Resend) ───────────────────────────────────────────
  RESEND_API_KEY: z.string().optional().default(''),
  RESEND_FROM_EMAIL: z
    .string()
    .email()
    .optional()
    .default('noreply@pginfo.local'),

  // ── WhatsApp ─────────────────────────────────────────────────
  WHATSAPP_API_URL: z.string().optional().default(''),
  WHATSAPP_API_KEY: z.string().optional().default(''),
  META_WHATSAPP_VERIFY_TOKEN: z.string().trim().default(''),
  META_WHATSAPP_APP_SECRET: z.string().trim().default(''),
  META_WHATSAPP_RENT_REMINDER_TEMPLATE: z
    .string()
    .trim()
    .regex(/^[a-z0-9_]*$/)
    .default(''),
  META_WHATSAPP_TENANCY_TEMPLATES_ENABLED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  META_WHATSAPP_RENT_REMINDER_BUTTON_PREFIX: z
    .union([z.literal(''), z.string().url().startsWith('https://')])
    .default(''),
  META_WHATSAPP_RENT_OVERDUE_BUTTON_PREFIX: z
    .union([z.literal(''), z.string().url().startsWith('https://')])
    .default(''),
  META_WHATSAPP_PAYMENT_LINK_BUTTON_PREFIX: z
    .union([z.literal(''), z.string().url().startsWith('https://')])
    .default(''),
  META_WHATSAPP_ACCESS_TOKEN: z.string().trim().default(''),
  META_WHATSAPP_PHONE_NUMBER_ID: z.string().trim().regex(/^\d*$/).default(''),
  META_WHATSAPP_API_VERSION: z
    .string()
    .regex(/^v\d+\.\d+$/)
    .default('v23.0'),
  META_WHATSAPP_TEMPLATE_LANGUAGE: z
    .string()
    .regex(/^[a-z]{2,3}(?:_[A-Z]{2})?$/)
    .default('en'),
  META_WHATSAPP_TEMPLATE_PARAMETER_FORMAT: z
    .enum(['POSITIONAL', 'NAMED'])
    .default('POSITIONAL'),

  // ── CORS ─────────────────────────────────────────────────────
  CORS_ORIGINS: z
    .string()
    .default('')
    .transform((value) => {
      const origins = value
        .split(',')
        .map((origin) => origin.trim().replace(/\/+$/, ''))
        .filter(Boolean);
      return origins.length ? [...new Set(origins)] : defaultCorsOrigins;
    }),

  // ── Rate Limiting ────────────────────────────────────────────
  THROTTLE_TTL: z.coerce.number().int().positive().default(60_000),
  THROTTLE_LIMIT: z.coerce.number().int().positive().default(100),

  // ── SMS OTP Service ──────────────────────────────────────────
  SMS_GATEWAY_URL: z.string().trim().optional().default(''),
  SMS_GATEWAY_HOST: z
    .string()
    .trim()
    .max(253)
    .regex(/^[a-z\d.-]*$/i, 'Use a hostname without a scheme or port')
    .default(''),
  SMS_GATEWAY_MOBILE: z.string().trim().optional().default(''),
  SMS_GATEWAY_PASSWORD: z.string().optional().default(''),
  SMS_GATEWAY_APIKEY: z.string().trim().optional().default(''),
  SMS_GATEWAY_PEID: z.string().trim().optional().default(''),
  SMS_GATEWAY_TEMPLATE_ID: z.string().trim().optional().default(''),
  SMS_GATEWAY_SENDER_ID: z.string().trim().optional().default(''),
  SMS_DEFAULT_APP_HASH: z.string().trim().optional().default(''),
  OTP_EXPIRY_SECONDS: z.coerce.number().pipe(z.literal(300)).default(300),
  OTP_RESEND_COOLDOWN_SECONDS: z.coerce
    .number()
    .int()
    .min(10)
    .max(300)
    .default(30),
  OTP_LENGTH: z.coerce.number().pipe(z.literal(4)).default(4),
  OTP_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(10).default(5),
  SMS_SIMULATE: z
    .string()
    .transform((v) => v === 'true')
    .default('false'),
}).superRefine((data, ctx) => {
  if (data.NODE_ENV === 'production') {
    if (data.JWT_SECRET.startsWith('change-me')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_SECRET'],
        message: 'JWT_SECRET must not use placeholder values in production',
      });
    }
    if (data.JWT_REFRESH_SECRET.startsWith('change-me')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_REFRESH_SECRET'],
        message:
          'JWT_REFRESH_SECRET must not use placeholder values in production',
      });
    }
    if (data.JWT_SECRET === data.JWT_REFRESH_SECRET) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_REFRESH_SECRET'],
        message: 'JWT_REFRESH_SECRET must differ from JWT_SECRET in production',
      });
    }
  }
});

export type EnvConfig = z.infer<typeof envSchema>;
