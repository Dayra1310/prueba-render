import { SetMetadata } from '@nestjs/common';

export type RateLimitPolicy = 'login' | 'escritura';

export const RATE_LIMIT_POLICY = 'rate-limit:policy';

export const RateLimit = (policy: RateLimitPolicy) =>
  SetMetadata(RATE_LIMIT_POLICY, policy);
