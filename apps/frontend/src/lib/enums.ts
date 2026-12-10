import { todayIso } from '@/lib/format';

const ISO_DATE_LENGTH = 10;

export const CALCULATION_METHODS = ['FIXED_COUNT', 'FIXED_AMOUNT', 'MARKUP_PERCENT'] as const;
export type CalculationMethod = (typeof CALCULATION_METHODS)[number];

export const RECURRENCE_TYPES = ['MONTHLY', 'EVERY_X_DAYS', 'WEEKLY', 'BIWEEKLY'] as const;
export type RecurrenceType = (typeof RECURRENCE_TYPES)[number];

export const CONTRACT_STATUSES = ['ACTIVE', 'COMPLETED', 'CANCELLED'] as const;
export type ContractStatus = (typeof CONTRACT_STATUSES)[number];

export const JAMEYA_STATUSES = ['ACTIVE', 'COMPLETED', 'CANCELLED'] as const;
export type JameyaStatus = (typeof JAMEYA_STATUSES)[number];

export const JAMEYA_RECURRENCE_TYPES = ['MONTHLY', 'WEEKLY'] as const;
export type JameyaRecurrenceType = (typeof JAMEYA_RECURRENCE_TYPES)[number];

export type JameyaDueStatus = 'PENDING' | 'PARTIALLY_PAID' | 'PAID';

export type JameyaCycleState = 'UPCOMING' | 'DUE' | 'LATE' | 'PARTIALLY_PAID_OUT' | 'PAID_OUT' | 'SETTLED';

export const CUSTOMER_STATUSES = ['ACTIVE', 'DELETED'] as const;
export type CustomerStatus = (typeof CUSTOMER_STATUSES)[number];

export const CUSTOMER_KINDS = ['CONTRACT', 'JAMEYA'] as const;
export type CustomerKind = (typeof CUSTOMER_KINDS)[number];

export const SUBSCRIPTION_STATUSES = ['TRIAL', 'ACTIVE', 'EXPIRED'] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

export const WALLET_ACCESS_LEVELS = ['NONE', 'ALL', 'SELECTED'] as const;
export type WalletAccess = (typeof WALLET_ACCESS_LEVELS)[number];

export const INSTALLMENT_STATUSES = ['PENDING', 'PARTIALLY_PAID', 'PAID', 'CANCELLED'] as const;
export type InstallmentStatus = (typeof INSTALLMENT_STATUSES)[number];

export type DisplayInstallmentStatus = InstallmentStatus | 'OVERDUE';

export function getDisplayInstallmentStatus(
  status: InstallmentStatus,
  dueDate: string,
  todayIsoDate: string = todayIso(),
): DisplayInstallmentStatus {
  const isOutstanding = status === 'PENDING' || status === 'PARTIALLY_PAID';
  return isOutstanding && dueDate.slice(0, ISO_DATE_LENGTH) < todayIsoDate ? 'OVERDUE' : status;
}
