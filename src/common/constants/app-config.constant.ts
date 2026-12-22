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
    FE: process.env.DOMAIN_FE || 'http://localhost:3001',
    BE: process.env.DOMAIN_BE || 'http://localhost:3000',
    // Cho phép trỏ dịch vụ nhận diện khuôn mặt sang môi trường khác (test/staging) qua biến môi trường
    API_PY: process.env.DOMAIN_API_PY || process.env.FACE_API_URL || 'https://api-face-fbv5.onrender.com'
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
