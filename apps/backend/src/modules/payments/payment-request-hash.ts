import { createHash } from 'node:crypto';
import { CreatePaymentDto } from './dto/create-payment.dto';

export function hashPaymentRequest(createPaymentDto: CreatePaymentDto): string {
  const canonicalRequest = [
    createPaymentDto.contractId,
    createPaymentDto.amount,
    createPaymentDto.paymentMethodId ?? null,
    createPaymentDto.paidAt ?? null,
    createPaymentDto.note ?? null,
    (createPaymentDto.allocations ?? []).map((allocation) => [allocation.installmentId, allocation.amount]),
  ];
  return createHash('sha256').update(JSON.stringify(canonicalRequest)).digest('hex');
}
