import { RequestMethod } from '@nestjs/common';
import { GUARDS_METADATA, METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { AccessLevel, Role } from '@prisma/client';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { IS_PLATFORM_ROUTE_KEY } from '../../common/decorators/platform-route.decorator';
import { IS_PUBLIC_KEY } from '../../common/decorators/public.decorator';
import { ROLES_KEY } from '../../common/decorators/roles.decorator';
import { WalletAccessGuard } from '../settings/wallet-access/wallet-access.guard';
import {
  ACCESS_KEY,
  AccessRequirement,
  ANY_STAFF_KEY,
  CUSTOMER_ACCESS_KEY,
  CustomerAccessRequirement,
} from './access.decorator';
import { hasAccess, PRESET_ACCESS, StaffAccessProfile } from './staff-access';

type Handler = (...args: unknown[]) => unknown;
type ControllerClass = { new (...args: never[]): unknown; prototype: Record<string, unknown> };

interface RouteRule {
  route: string;
  isPublic: boolean;
  isPlatform: boolean;
  roles: Role[] | undefined;
  requirement: AccessRequirement | undefined;
  customerRequirement: CustomerAccessRequirement | undefined;
  anyStaff: boolean;
  needsWallets: boolean;
}

const SOURCE_ROOT = join(__dirname, '..', '..');

function findControllerFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) {
      return findControllerFiles(path);
    }
    return entry.endsWith('.controller.ts') ? [path] : [];
  });
}

function metadata<T>(key: string, handler: Handler, controller: ControllerClass): T | undefined {
  return (Reflect.getMetadata(key, handler) as T | undefined) ?? (Reflect.getMetadata(key, controller) as T | undefined);
}

function joinPath(...parts: string[]): string {
  return parts
    .flatMap((part) => part.split('/'))
    .filter(Boolean)
    .join('/');
}

function collectRoutes(): RouteRule[] {
  const controllers = findControllerFiles(SOURCE_ROOT).flatMap((file) =>
    Object.values(require(file) as Record<string, unknown>).filter(
      (value): value is ControllerClass =>
        typeof value === 'function' && Reflect.hasMetadata(PATH_METADATA, value),
    ),
  );
  return controllers.flatMap((controller) => {
    const basePath = Reflect.getMetadata(PATH_METADATA, controller) as string;
    return Object.getOwnPropertyNames(controller.prototype)
      .map((name) => controller.prototype[name])
      .filter((handler): handler is Handler => typeof handler === 'function' && Reflect.hasMetadata(METHOD_METADATA, handler))
      .map((handler) => {
        const method = RequestMethod[Reflect.getMetadata(METHOD_METADATA, handler) as RequestMethod];
        const guards = [
          ...((Reflect.getMetadata(GUARDS_METADATA, controller) as unknown[] | undefined) ?? []),
          ...((Reflect.getMetadata(GUARDS_METADATA, handler) as unknown[] | undefined) ?? []),
        ];
        return {
          route: `${method} ${joinPath(basePath, Reflect.getMetadata(PATH_METADATA, handler) as string)}`,
          isPublic: metadata<boolean>(IS_PUBLIC_KEY, handler, controller) === true,
          isPlatform: metadata<boolean>(IS_PLATFORM_ROUTE_KEY, handler, controller) === true,
          roles: metadata<Role[]>(ROLES_KEY, handler, controller),
          requirement: metadata<AccessRequirement>(ACCESS_KEY, handler, controller),
          customerRequirement: metadata<CustomerAccessRequirement>(CUSTOMER_ACCESS_KEY, handler, controller),
          anyStaff: metadata<boolean>(ANY_STAFF_KEY, handler, controller) === true,
          needsWallets: guards.includes(WalletAccessGuard),
        };
      });
  });
}

function staffMayReach(rule: RouteRule): boolean {
  return !rule.isPublic && !rule.isPlatform && (!rule.roles || rule.roles.includes(Role.STAFF));
}

function allowsStaff(rule: RouteRule, profile: StaffAccessProfile): boolean {
  if (!staffMayReach(rule)) {
    return false;
  }
  if (rule.needsWallets && profile.modules.wallets === AccessLevel.HIDDEN) {
    return false;
  }
  if (rule.requirement) {
    const { module, level, action } = rule.requirement;
    return hasAccess(profile, module, level) && (!action || profile.actions[action]);
  }
  if (rule.customerRequirement) {
    const { level, action } = rule.customerRequirement;
    return hasAccess(profile, 'customers', level) && (!action || profile.actions[action]);
  }
  return rule.anyStaff;
}

const STAFF_ROUTES_TODAY = [
  'GET auth/me',
  'PATCH auth/password',
  'DELETE auth/account',
  'POST auth/2fa/setup',
  'POST auth/2fa/enable',
  'POST auth/2fa/disable',
  'GET announcements/subscribers',
  'GET announcements',
  'POST contracts',
  'GET contracts',
  'GET contracts/:id',
  'POST customers',
  'GET customers',
  'GET customers/duplicates',
  'GET customers/:id',
  'GET customers/:id/notifications',
  'PATCH customers/:id',
  'PATCH customers/:id/restore',
  'DELETE customers/:id',
  'GET dashboard',
  'POST jameyas',
  'POST jameyas/preview',
  'GET jameyas',
  'GET jameyas/:id',
  'POST jameyas/:id/payments',
  'GET jameyas/:id/payments',
  'GET payment-claims',
  'PATCH payment-claims/:id/approve',
  'PATCH payment-claims/:id/decline',
  'POST payments',
  'GET payments',
  'POST push/devices',
  'DELETE push/devices',
  'POST reminders/test',
  'GET reports',
  'POST share-links',
  'GET support',
  'POST support',
  'POST support/mark-seen',
];

const WALLET_ROUTES_TODAY = [
  'GET settings/counterparties',
  'POST settings/counterparties',
  'GET settings/counterparties/:id',
  'GET settings/counterparties/:id/history',
  'GET settings/payment-methods/:paymentMethodId/transactions',
  'GET settings/payment-methods/:paymentMethodId/transactions/summary',
  'POST settings/payment-methods/:paymentMethodId/transactions',
  'GET settings/payment-methods',
];

const AGREED_ADDITIONS = ['GET offers', 'GET settings/branding'];
const AGREED_REMOVALS = ['POST reminders/test'];

function expectedFor(routesToday: string[]): string[] {
  return [...routesToday.filter((route) => !AGREED_REMOVALS.includes(route)), ...AGREED_ADDITIONS].sort();
}

describe('Route access rules', () => {
  const routes = collectRoutes();

  it('finds the controllers', () => {
    expect(routes.length).toBeGreaterThan(80);
  });

  it('gives every route a staff member can reach an explicit access rule', () => {
    const undeclared = routes
      .filter(staffMayReach)
      .filter((rule) => !rule.requirement && !rule.customerRequirement && !rule.anyStaff)
      .map((rule) => rule.route);
    expect(undeclared).toEqual([]);
  });

  it('keeps existing staff with wallet access on exactly the routes they have today, plus the agreed changes', () => {
    const allowed = routes.filter((rule) => allowsStaff(rule, PRESET_ACCESS.full)).map((rule) => rule.route);
    expect(allowed.sort()).toEqual(expectedFor([...STAFF_ROUTES_TODAY, ...WALLET_ROUTES_TODAY]));
  });

  it('keeps existing staff without wallet access on exactly the routes they have today, plus the agreed changes', () => {
    const withoutWallets: StaffAccessProfile = {
      ...PRESET_ACCESS.full,
      modules: { ...PRESET_ACCESS.full.modules, wallets: AccessLevel.HIDDEN },
    };
    const allowed = routes.filter((rule) => allowsStaff(rule, withoutWallets)).map((rule) => rule.route);
    expect(allowed.sort()).toEqual(expectedFor(STAFF_ROUTES_TODAY));
  });

  it('gives a staff member with no access only the account and support routes', () => {
    const allowed = routes
      .filter((rule) => allowsStaff(rule, { ...PRESET_ACCESS.full, modules: emptyModules(), actions: noActions() }))
      .map((rule) => rule.route);
    expect(allowed.sort()).toEqual(
      [
        'GET auth/me',
        'PATCH auth/password',
        'DELETE auth/account',
        'POST auth/2fa/setup',
        'POST auth/2fa/enable',
        'POST auth/2fa/disable',
        'GET dashboard',
        'POST push/devices',
        'DELETE push/devices',
        'POST share-links',
        'GET support',
        'POST support',
        'POST support/mark-seen',
        'GET settings/branding',
      ].sort(),
    );
  });
});

function emptyModules(): StaffAccessProfile['modules'] {
  return Object.fromEntries(Object.keys(PRESET_ACCESS.full.modules).map((module) => [module, AccessLevel.HIDDEN])) as StaffAccessProfile['modules'];
}

function noActions(): StaffAccessProfile['actions'] {
  return Object.fromEntries(Object.keys(PRESET_ACCESS.full.actions).map((action) => [action, false])) as StaffAccessProfile['actions'];
}
