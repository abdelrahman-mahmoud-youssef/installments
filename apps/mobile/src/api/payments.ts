import { apiClient } from './client';

const IDEMPOTENCY_KEY_HEADER = 'Idempotency-Key';
import { ContractPayment } from './contracts';

export interface ManualAllocation {
  installmentId: string;
  amount: number;
}

export interface CreatePaymentInput {
  contractId: string;
  amount: number;
  paymentMethodId?: string;
  paidAt: string;
  note?: string;
  allocations?: ManualAllocation[];
}

export function createPayment(input: CreatePaymentInput, idempotencyKey: string): Promise<ContractPayment> {
  return apiClient.post('payments', input, { [IDEMPOTENCY_KEY_HEADER]: idempotencyKey });
}
