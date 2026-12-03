import {
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import {
  InjectThrottlerOptions,
  InjectThrottlerStorage,
  ThrottlerGuard,
} from '@nestjs/throttler';
import type {
  ThrottlerLimitDetail,
  ThrottlerModuleOptions,
  ThrottlerRequest,
  ThrottlerStorage,
} from '@nestjs/throttler';
import {
  RATE_LIMIT_POLICY,
  RateLimitPolicy,
} from './rate-limit-policy.decorator';

@Injectable()
export class RateLimitGuard extends ThrottlerGuard {
  constructor(
    @InjectThrottlerOptions() options: ThrottlerModuleOptions,
    @InjectThrottlerStorage() storage: ThrottlerStorage,
    reflector: Reflector,
    private readonly configService: ConfigService,
  ) {
    super(options, storage, reflector);
  }

  protected async handleRequest(request: ThrottlerRequest): Promise<boolean> {
    const policy = this.reflector.getAllAndOverride<RateLimitPolicy>(
      RATE_LIMIT_POLICY,
      [request.context.getHandler(), request.context.getClass()],
    );

    if (!policy) {
      return super.handleRequest(request);
    }

    const limitVariable =
      policy === 'login' ? 'THROTTLE_LOGIN_LIMIT' : 'THROTTLE_ESCRITURA_LIMIT';
    const limit = this.configService.getOrThrow<number>(limitVariable);
    const ttl = this.configService.getOrThrow<number>('THROTTLE_TTL');

    return super.handleRequest({
      ...request,
      limit,
      ttl,
      blockDuration: ttl,
    });
  }

  protected async throwThrottlingException(
    context: ExecutionContext,
    detail: ThrottlerLimitDetail,
  ): Promise<void> {
    const segundos = Math.max(1, Math.ceil(detail.timeToBlockExpire));
    const { res } = this.getRequestResponse(context);
    this.setResponseHeader(res, 'Retry-After', segundos);

    throw new HttpException(
      {
        statusCode: HttpStatus.TOO_MANY_REQUESTS,
        message: `Demasiadas solicitudes, intenta de nuevo en ${segundos} segundos`,
        error: 'Too Many Requests',
      },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
