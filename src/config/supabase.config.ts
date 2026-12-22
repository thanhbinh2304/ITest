import { registerAs } from '@nestjs/config';
import { AppConfig } from 'common/constants';

import { env } from './env.config';

export default registerAs('supabase', () => ({
  url: env.SUPABASE_URL,
  serviceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY,
  buckets: AppConfig.ALLOWED_BUCKETS
}));
