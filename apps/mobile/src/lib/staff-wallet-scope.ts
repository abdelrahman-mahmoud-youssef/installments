import type { WalletAccess } from '@/api/auth';

export type WalletScope = Exclude<WalletAccess, 'NONE'>;

export interface WalletGrant {
  walletAccess: WalletAccess;
  paymentMethodIds: readonly string[];
}

export function initialWalletScope(grant: WalletGrant): WalletScope {
  return grant.walletAccess === 'SELECTED' ? 'SELECTED' : 'ALL';
}

function sameIds(first: readonly string[], second: readonly string[]): boolean {
  return first.length === second.length && first.every((id) => second.includes(id));
}

export function hasWalletScopeChanged(current: WalletGrant, scope: WalletScope, selectedIds: readonly string[]): boolean {
  if (current.walletAccess !== scope) {
    return true;
  }
  return scope === 'SELECTED' && !sameIds(current.paymentMethodIds, selectedIds);
}
