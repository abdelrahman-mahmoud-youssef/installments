import {
  LayoutDashboard,
  Users,
  FileText,
  HandCoins,
  BarChart3,
  Megaphone,
  Settings,
  History,
  UserCog,
  UsersRound,
  ReceiptText,
  Sparkles,
  Wallet,
  LifeBuoy,
  type LucideIcon,
} from 'lucide-react';
import type { AccessModule } from './access';
import { routes } from './routes';

export type NavigationAudience = 'everyone' | 'admins' | AccessModule;

export interface NavigationItem {
  labelKey: string;
  href: string;
  icon: LucideIcon;
  audience: NavigationAudience;
}

export const navigationItems = [
  { labelKey: 'dashboard', href: routes.dashboard, icon: LayoutDashboard, audience: 'everyone' },
  { labelKey: 'customers', href: routes.customers, icon: Users, audience: 'customers' },
  { labelKey: 'contracts', href: routes.contracts, icon: FileText, audience: 'contracts' },
  { labelKey: 'jameyas', href: routes.jameyas, icon: HandCoins, audience: 'jameyas' },
  { labelKey: 'jameyaMembers', href: routes.jameyaMembers, icon: UsersRound, audience: 'jameyas' },
  { labelKey: 'paymentClaims', href: routes.paymentClaims, icon: ReceiptText, audience: 'paymentClaims' },
  { labelKey: 'reports', href: routes.reports, icon: BarChart3, audience: 'reports' },
  { labelKey: 'announcements', href: routes.announcements, icon: Megaphone, audience: 'adsAndOffers' },
  { labelKey: 'offers', href: routes.offers, icon: Sparkles, audience: 'adsAndOffers' },
  { labelKey: 'paymentMethods', href: routes.paymentMethods, icon: Wallet, audience: 'wallets' },
  { labelKey: 'staff', href: routes.staff, icon: UserCog, audience: 'admins' },
  { labelKey: 'activity', href: routes.activity, icon: History, audience: 'activityLog' },
  { labelKey: 'settings', href: routes.settings, icon: Settings, audience: 'admins' },
  { labelKey: 'support', href: routes.support, icon: LifeBuoy, audience: 'everyone' },
] as const satisfies readonly NavigationItem[];

export interface NavigationAccess {
  isAdmin: boolean;
  canView: (module: AccessModule) => boolean;
}

export function isNavigationItemVisible(item: NavigationItem, access: NavigationAccess): boolean {
  if (item.audience === 'everyone') {
    return true;
  }
  if (item.audience === 'admins') {
    return access.isAdmin;
  }
  return access.canView(item.audience);
}

export function isModuleNavigationItem(item: NavigationItem): boolean {
  return item.audience !== 'everyone' && item.audience !== 'admins';
}
