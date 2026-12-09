import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import { Role, WalletAccess } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { addUtcDays, getUtcToday } from '../../common/date/utc-date';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { prepareTestDatabase } from '../../test-support/test-database';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { JwtStrategy } from '../auth/jwt.strategy';
import { ContractsController } from '../contracts/contracts.controller';
import { ContractsService } from '../contracts/contracts.service';
import { CustomersController } from '../customers/customers.controller';
import { CustomersService } from '../customers/customers.service';
import { DashboardController } from '../dashboard/dashboard.controller';
import { DashboardService } from '../dashboard/dashboard.service';
import { ShareLinksService } from '../share-links/share-links.service';
import { StorageService } from '../storage/storage.service';
import { UsersController } from '../users/users.controller';
import { UsersService } from '../users/users.service';
import { AccessGuard } from './access.guard';
import { PRESET_ACCESS, StaffAccessProfile } from './staff-access';

const JWT_SECRET = 'e2e-jwt-secret-that-is-long-enough';

interface Shop {
  tenantId: string;
  adminToken: string;
  staffId: string;
  staffToken: string;
}

describe('Staff access', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwt: JwtService;
  let baseUrl: string;

  beforeAll(async () => {
    prepareTestDatabase();
    const moduleRef = await Test.createTestingModule({
      imports: [
        PassportModule,
        JwtModule.register({ secret: JWT_SECRET, signOptions: { expiresIn: '1h' } }),
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true, load: [() => ({ JWT_SECRET })] }),
      ],
      controllers: [CustomersController, ContractsController, DashboardController, UsersController],
      providers: [
        PrismaService,
        CustomersService,
        ContractsService,
        DashboardService,
        UsersService,
        JwtStrategy,
        { provide: StorageService, useValue: {} },
        { provide: ShareLinksService, useValue: { getOrCreate: async () => ({ code: 'code' }) } },
        { provide: APP_GUARD, useClass: JwtAuthGuard },
        { provide: APP_GUARD, useClass: RolesGuard },
        { provide: APP_GUARD, useClass: AccessGuard },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
    await app.listen(0);
    baseUrl = await app.getUrl();
    prisma = app.get(PrismaService);
    jwt = app.get(JwtService);
  }, 120_000);

  afterAll(async () => {
    await app.close();
  });

  function request(token: string, method: string, path: string, body?: unknown): Promise<Response> {
    return fetch(`${baseUrl}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  async function sign(tenantId: string, userId: string, role: Role): Promise<string> {
    return jwt.signAsync({ sub: userId, tenantId, role, email: `${userId}@example.com`, name: role });
  }

  async function createShop(options: { jameyaEnabled?: boolean } = {}): Promise<Shop> {
    const suffix = randomUUID();
    const tenant = await prisma.tenant.create({
      data: {
        name: `Shop ${suffix}`,
        slug: `shop-${suffix}`,
        subscriptionExpiresOn: addUtcDays(getUtcToday(), 30),
        jameyaEnabled: options.jameyaEnabled ?? true,
      },
    });
    const owner = await prisma.user.create({
      data: { tenantId: tenant.id, name: 'Owner', email: `owner-${suffix}@example.com`, passwordHash: 'x', role: Role.ADMIN },
    });
    const adminToken = await sign(tenant.id, owner.id, Role.ADMIN);
    const created = await (
      await request(adminToken, 'POST', '/staff', {
        name: 'Staff',
        email: `staff-${suffix}@example.com`,
        password: 'password123',
        preset: 'full',
      })
    ).json();
    return { tenantId: tenant.id, adminToken, staffId: created.id, staffToken: await sign(tenant.id, created.id, Role.STAFF) };
  }

  async function setAccess(shop: Shop, access: StaffAccessProfile): Promise<Response> {
    return request(shop.adminToken, 'PUT', `/staff/${shop.staffId}/access`, access);
  }

  async function createCustomer(token: string, name: string, kind?: 'CONTRACT' | 'JAMEYA'): Promise<{ id: string }> {
    const response = await request(token, 'POST', '/customers', {
      name,
      phone: `010${Math.floor(10_000_000 + Math.random() * 89_999_999)}`,
      kind,
    });
    expect(response.status).toBe(201);
    return response.json();
  }

  async function createContract(token: string, customerId: string): Promise<Response> {
    const today = getUtcToday().toISOString().slice(0, 10);
    return request(token, 'POST', '/contracts', {
      customerId,
      productName: 'Phone',
      productPrice: 120_000,
      downPayment: 0,
      calculationMethod: 'FIXED_COUNT',
      installmentCount: 12,
      recurrenceType: 'MONTHLY',
      startDate: today,
      firstPaymentDate: today,
    });
  }

  async function expectDenied(response: Response): Promise<void> {
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ code: 'ACCESS_DENIED' });
  }

  it('creates staff from a preset and keeps the old default when no preset is sent', async () => {
    const shop = await createShop();
    const cashier = await (
      await request(shop.adminToken, 'POST', '/staff', {
        name: 'Cashier',
        email: `cashier-${randomUUID()}@example.com`,
        password: 'password123',
        preset: 'cashier',
      })
    ).json();
    expect(cashier).toMatchObject({ access: PRESET_ACCESS.cashier, preset: 'cashier', walletAccess: WalletAccess.ALL });

    const fromOldApp = await (
      await request(shop.adminToken, 'POST', '/staff', {
        name: 'Old app',
        email: `old-${randomUUID()}@example.com`,
        password: 'password123',
      })
    ).json();
    expect(fromOldApp.walletAccess).toBe(WalletAccess.NONE);
    expect(fromOldApp.access.modules).toMatchObject({ ...PRESET_ACCESS.full.modules, wallets: 'HIDDEN' });

    const presets = await (await request(shop.adminToken, 'GET', '/staff/access-presets')).json();
    expect(Object.keys(presets)).toEqual(['full', 'cashier', 'collector', 'jameyaManager', 'accountant']);
  });

  it('lets full-access staff work as today but not cancel a contract', async () => {
    const shop = await createShop();
    const customer = await createCustomer(shop.staffToken, 'Buyer');
    const contract = await (await createContract(shop.staffToken, customer.id)).json();
    expect((await request(shop.staffToken, 'GET', `/contracts/${contract.id}`)).status).toBe(200);
    await expectDenied(await request(shop.staffToken, 'PATCH', `/contracts/${contract.id}/status`, { status: 'CANCELLED' }));

    const withSwitch = { ...PRESET_ACCESS.full, actions: { ...PRESET_ACCESS.full.actions, cancelContract: true } };
    expect((await setAccess(shop, withSwitch)).status).toBe(200);
    expect(
      (await request(shop.staffToken, 'PATCH', `/contracts/${contract.id}/status`, { status: 'CANCELLED' })).status,
    ).toBe(200);
  });

  it('applies a collector preset: view customers, work on contracts, nothing else', async () => {
    const shop = await createShop();
    const customer = await createCustomer(shop.adminToken, 'Buyer');
    expect((await setAccess(shop, PRESET_ACCESS.collector)).status).toBe(200);

    expect((await request(shop.staffToken, 'GET', '/customers')).status).toBe(200);
    await expectDenied(await request(shop.staffToken, 'POST', '/customers', { name: 'New', phone: '01000000001' }));
    await expectDenied(await request(shop.staffToken, 'DELETE', `/customers/${customer.id}`));
    expect((await createContract(shop.staffToken, customer.id)).status).toBe(201);
    await expectDenied(await request(shop.staffToken, 'GET', '/customers?kind=JAMEYA'));
  });

  it('refuses access choices that do not fit together', async () => {
    const shop = await createShop();
    const contractsWithoutCustomers: StaffAccessProfile = {
      modules: { ...PRESET_ACCESS.collector.modules, customers: 'HIDDEN' },
      actions: { ...PRESET_ACCESS.collector.actions, adjustWalletBalance: true },
    };
    const response = await setAccess(shop, contractsWithoutCustomers);
    expect(response.status).toBe(400);
    expect((await response.json()).violations).toEqual(['contractsNeedCustomers', 'adjustBalanceNeedsWallets']);

    const reportsAct = { ...PRESET_ACCESS.full, modules: { ...PRESET_ACCESS.full.modules, reports: 'ACT' } };
    expect((await setAccess(shop, reportsAct as StaffAccessProfile)).status).toBe(400);
  });

  it('keeps jameya members under the jameyas module and contract customers under customers', async () => {
    const shop = await createShop();
    const buyer = await createCustomer(shop.adminToken, 'Buyer');
    const member = await createCustomer(shop.adminToken, 'Member', 'JAMEYA');
    expect((await setAccess(shop, PRESET_ACCESS.jameyaManager)).status).toBe(200);

    const listed = await (await request(shop.staffToken, 'GET', '/customers')).json();
    expect(listed.data.map((item: { id: string }) => item.id)).toEqual([member.id]);
    expect((await request(shop.staffToken, 'GET', '/customers?kind=JAMEYA')).status).toBe(200);
    await expectDenied(await request(shop.staffToken, 'GET', '/customers?kind=CONTRACT'));
    expect((await request(shop.staffToken, 'GET', `/customers/${member.id}`)).status).toBe(200);
    await expectDenied(await request(shop.staffToken, 'GET', `/customers/${buyer.id}`));
    expect((await createCustomer(shop.staffToken, 'New member', 'JAMEYA')).id).toBeDefined();
    await expectDenied(await request(shop.staffToken, 'POST', '/customers', { name: 'Buyer 2', phone: '01000000002' }));
  });

  it('hides jameya members when the shop has jameyas switched off', async () => {
    const shop = await createShop({ jameyaEnabled: false });
    const member = await createCustomer(shop.adminToken, 'Member', 'JAMEYA');
    await expectDenied(await request(shop.staffToken, 'GET', '/customers?kind=JAMEYA'));
    await expectDenied(await request(shop.staffToken, 'GET', `/customers/${member.id}`));
  });

  it('trims what each module shows when the neighbouring module is hidden', async () => {
    const shop = await createShop();
    const customer = await createCustomer(shop.adminToken, 'Buyer');
    await prisma.customer.update({ where: { id: customer.id }, data: { address: 'Secret street', notes: 'Secret' } });
    const contract = await (await createContract(shop.adminToken, customer.id)).json();

    const customersOnly: StaffAccessProfile = {
      modules: { ...PRESET_ACCESS.collector.modules, contracts: 'HIDDEN', paymentClaims: 'HIDDEN' },
      actions: PRESET_ACCESS.collector.actions,
    };
    expect((await setAccess(shop, customersOnly)).status).toBe(200);
    expect((await (await request(shop.staffToken, 'GET', `/customers/${customer.id}`)).json()).contracts).toEqual([]);

    const contractsOnly: StaffAccessProfile = {
      modules: { ...PRESET_ACCESS.collector.modules, customers: 'HIDDEN', contracts: 'VIEW', paymentClaims: 'HIDDEN' },
      actions: PRESET_ACCESS.collector.actions,
    };
    expect((await setAccess(shop, contractsOnly)).status).toBe(200);
    const detail = await (await request(shop.staffToken, 'GET', `/contracts/${contract.id}`)).json();
    expect(Object.keys(detail.customer).sort()).toEqual(['id', 'name', 'phone', 'publicId']);
  });

  it('shows today\'s work without figures unless the dashboard module is on', async () => {
    const shop = await createShop();
    const customer = await createCustomer(shop.adminToken, 'Buyer');
    await createContract(shop.adminToken, customer.id);

    expect((await setAccess(shop, PRESET_ACCESS.collector)).status).toBe(200);
    const work = await (await request(shop.staffToken, 'GET', '/dashboard')).json();
    expect(work.dueToday).toHaveLength(1);
    expect(work).toMatchObject({ totalExpectedToday: 0, totalCustomers: 0, activeContracts: 0, overdueBalance: 0 });

    expect((await setAccess(shop, PRESET_ACCESS.full)).status).toBe(200);
    const full = await (await request(shop.staffToken, 'GET', '/dashboard')).json();
    expect(full).toMatchObject({ totalCustomers: 1, activeContracts: 1 });
    expect(full.totalExpectedToday).toBeGreaterThan(0);

    expect((await setAccess(shop, PRESET_ACCESS.jameyaManager)).status).toBe(200);
    const none = await (await request(shop.staffToken, 'GET', '/dashboard')).json();
    expect(none).toMatchObject({ dueToday: [], overdue: [], dueNext7Days: [], recentPayments: [], totalCustomers: 0 });
  });

  it('keeps the old wallet-access setting and the wallets module in step', async () => {
    const shop = await createShop();
    const walletNone = await request(shop.adminToken, 'PATCH', `/staff/${shop.staffId}/wallet-access`, {
      walletAccess: 'NONE',
    });
    expect((await walletNone.json()).access.modules.wallets).toBe('HIDDEN');

    const walletAll = await request(shop.adminToken, 'PATCH', `/staff/${shop.staffId}/wallet-access`, {
      walletAccess: 'ALL',
    });
    expect((await walletAll.json()).access.modules.wallets).toBe('ACT');

    await request(shop.adminToken, 'PATCH', `/staff/${shop.staffId}/wallet-access`, { walletAccess: 'NONE' });
    const reopened = await (await setAccess(shop, PRESET_ACCESS.accountant)).json();
    expect(reopened).toMatchObject({ walletAccess: WalletAccess.ALL, preset: 'accountant' });
  });

  it('denies everything to a staff member without an access row', async () => {
    const shop = await createShop();
    await prisma.staffAccess.delete({ where: { userId: shop.staffId } });
    await expectDenied(await request(shop.staffToken, 'GET', '/customers'));
    await expectDenied(await request(shop.staffToken, 'GET', '/contracts'));
  });

  it('never lets staff manage staff, and marks each refusal as access denied', async () => {
    const shop = await createShop();
    await expectDenied(await request(shop.staffToken, 'GET', '/staff'));
    await expectDenied(await request(shop.staffToken, 'PUT', `/staff/${shop.staffId}/access`, PRESET_ACCESS.full));
    await expectDenied(
      await request(shop.staffToken, 'POST', '/staff', {
        name: 'Second staff',
        email: `second-${shop.staffId}@example.com`,
        password: 'temporary-password',
      }),
    );
  });
});
