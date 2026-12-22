import Redis from 'ioredis';

import { env } from './env.config';

const redisClient = new Redis({
  host: env.REDIS_HOST,
  port: parseInt(env.REDIS_PORT || '6379', 10),
  password: env.REDIS_PASSWORD || undefined,
  maxRetriesPerRequest: null,
  retryStrategy(times) {
    const delay = Math.min(times * 50, 2000);
    return delay;
  },
  reconnectOnError(err) {
    if (err.message.includes('ECONNRESET')) {
      return true;
    }
    return false;
  },
  keepAlive: 30000,
  enableOfflineQueue: true
});

export default redisClient;
