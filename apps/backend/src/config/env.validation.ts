import * as Joi from 'joi';

const b2VarSchema = Joi.string().when('STORAGE_PROVIDER', {
  is: 'local',
  then: Joi.optional().allow(''),
  otherwise: Joi.required(),
});

export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'production', 'test').default('development'),
  PORT: Joi.number().port().default(3001),
  LOG_LEVEL: Joi.string()
    .valid('fatal', 'error', 'warn', 'info', 'debug', 'trace')
    .default('info'),
  LOG_PRETTY: Joi.boolean().default(false),
  DATABASE_URL: Joi.string().uri().required(),
  JWT_SECRET: Joi.string().min(16).required(),
  JWT_EXPIRES_IN: Joi.string().required(),
  TWO_FACTOR_ENCRYPTION_KEY: Joi.string().min(32).required(),
  PLATFORM_ADMIN_EMAIL: Joi.string().email({ tlds: { allow: false } }).allow('').optional(),
  PLATFORM_ADMIN_PASSWORD: Joi.string().min(12).when('PLATFORM_ADMIN_EMAIL', {
    is: Joi.string().email({ tlds: { allow: false } }).required(),
    then: Joi.required(),
    otherwise: Joi.optional().allow(''),
  }),
  PLATFORM_ADMIN_NAME: Joi.string().default('Platform Admin'),
  FRONTEND_URL: Joi.string().optional(),
  TRUSTED_PROXY_HOPS: Joi.number().integer().min(0).default(0),
  PROXY_SHARED_SECRET: Joi.string().min(32).allow('').optional(),
  ROOT_DOMAIN: Joi.string().optional(),
  MIN_MOBILE_APP_VERSION: Joi.string().pattern(/^\d{1,3}\.\d{1,3}\.\d{1,3}$/).allow('').optional(),
  REDIS_URL: Joi.string().uri().optional(),
  REDIS_HOST: Joi.string().default('localhost'),
  REDIS_PORT: Joi.number().port().default(6379),
  RESEND_API_KEY: Joi.string().allow('').optional(),
  RESEND_FROM_EMAIL: Joi.string().allow('').optional(),
  TELEGRAM_BOT_TOKEN: Joi.string().allow('').optional(),
  WHATSAPP_PHONE_NUMBER_ID: Joi.string().allow('').optional(),
  WHATSAPP_ACCESS_TOKEN: Joi.string().allow('').optional(),
  WHATSAPP_WEBHOOK_VERIFY_TOKEN: Joi.string().allow('').optional(),
  WHATSAPP_APP_SECRET: Joi.string().allow('').optional(),
  REMINDER_HOUR: Joi.number().integer().min(0).max(23).default(8),
  EVENING_SUMMARY_HOUR: Joi.number().integer().min(0).max(23).default(20),
  UPLOADS_DIR: Joi.string().default('./uploads'),
  STORAGE_PROVIDER: Joi.string().valid('backblaze', 'local').default('backblaze'),
  B2_KEY_ID: b2VarSchema,
  B2_APPLICATION_KEY: b2VarSchema,
  B2_BUCKET: b2VarSchema,
  B2_ENDPOINT: b2VarSchema,
  B2_REGION: Joi.string().default('us-west-004'),
});
