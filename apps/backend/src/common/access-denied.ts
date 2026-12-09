import { ForbiddenException } from '@nestjs/common';
import { ACCESS_DENIED_ERROR_CODE } from './constants';

const DEFAULT_ACCESS_DENIED_MESSAGE = 'You do not have access to this.';

export function accessDenied(message: string = DEFAULT_ACCESS_DENIED_MESSAGE): ForbiddenException {
  return new ForbiddenException({
    statusCode: 403,
    error: 'Forbidden',
    message,
    code: ACCESS_DENIED_ERROR_CODE,
  });
}
