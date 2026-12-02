import { ApiError } from '@/api/client';
import { CUSTOMER_IN_USE_ERROR_CODE } from '@/api/customers';

export function customerDeleteErrorKey(error: unknown): string {
  return error instanceof ApiError && error.code === CUSTOMER_IN_USE_ERROR_CODE
    ? 'customerActions.inUse'
    : 'common.genericError';
}
