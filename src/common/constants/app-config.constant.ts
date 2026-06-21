import { env } from 'config';

export const AppConfig = {
  STAGES: {
    DEV: 'dev',
    PRODUCTION: 'production',
    TEST: 'test'
  },
  LOGGER: {
    LOGTAIL_LEVEL: 'warn',
    CONSOLE_LEVEL: 'debug'
  },

  ROLE: {
    STUDENT: 'STUDENT',
    TEACHER: 'TEACHER',
    ADMIN: 'ADMIN'
  },

  DOMAIN: {
    FE: '',
    BE: 'https://itest-c88n.onrender.com',
    API_PY: 'https://api-face-fbv5.onrender.com'
  },
  PASSWORD: {
    MIN_LENGTH: 6,
    SALT_ROUNDS: 10
  },
  ALLOWED_BUCKETS: [env.SUPABASE_STORAGE_BUCKET_EXAM],

  CORS: {
    ORIGINS: process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(',') : 'http://localhost:3001',
    METHODS: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    CREDENTIALS: true
  }
} as const;
