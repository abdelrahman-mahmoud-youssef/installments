import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';
import { IDEMPOTENCY_KEY_HEADER } from '../constants';

export const IdempotencyKey = createParamDecorator(
  (_data: unknown, context: ExecutionContext): string | undefined =>
    context.switchToHttp().getRequest<Request>().header(IDEMPOTENCY_KEY_HEADER),
);
