import { z } from 'zod';
import { ACCESS_ACTIONS, ACCESS_LEVELS, ACCESS_MODULES, ACCESS_PRESETS } from '@/lib/access';

export const createStaffSchema = z.object({
  name: z.string().min(1, 'Name is required.').max(200),
  email: z.email('Enter a valid email address.'),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
  preset: z.enum(ACCESS_PRESETS),
});

export type CreateStaffInput = z.infer<typeof createStaffSchema>;

export const STAFF_WALLET_SCOPES = ['ALL', 'SELECTED'] as const;
export type StaffWalletScope = (typeof STAFF_WALLET_SCOPES)[number];

export interface StaffWalletAccessInput {
  walletAccess: StaffWalletScope;
  paymentMethodIds: string[];
}

export const staffAccessSchema = z
  .object({
    modules: z.record(z.enum(ACCESS_MODULES), z.enum(ACCESS_LEVELS)),
    actions: z.record(z.enum(ACCESS_ACTIONS), z.boolean()),
    walletAccess: z.enum(STAFF_WALLET_SCOPES),
    paymentMethodIds: z.array(z.string()),
  })
  .refine(
    (data) => data.modules.wallets === 'HIDDEN' || data.walletAccess !== 'SELECTED' || data.paymentMethodIds.length > 0,
    { path: ['paymentMethodIds'], message: 'Select at least one wallet.' },
  );

export type StaffAccessInput = z.infer<typeof staffAccessSchema>;
