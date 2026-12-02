import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import { ContractStatus, CustomerStatus, JameyaStatus, RecurrenceType, Role } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { addUtcDays, getUtcToday } from '../../common/date/utc-date';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { prepareTestDatabase } from '../../test-support/test-database';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { JwtStrategy } from '../auth/jwt.strategy';
import { ContractsController } from '../contracts/contracts.controller';
import { ContractsService } from '../contracts/contracts.service';
import { JameyaPaymentsService } from '../jameyas/jameya-payments.service';
import { JameyaPayoutsService } from '../jameyas/jameya-payouts.service';
import { JameyasController } from '../jameyas/jameyas.controller';
import { JameyasService } from '../jameyas/jameyas.service';
import { ShareLinksService } from '../share-links/share-links.service';
import { StorageService } from '../storage/storage.service';
import { CustomersController } from './customers.controller';
import { CustomersService } from './customers.service';

const JWT_SECRET = 'e2e-jwt-secret-that-is-long-enough';
const isoDate = (date: Date) => date.toISOString().slice(0, 10);
const PHONE_FROM_CONTACTS = '‭0102 6099476‬';

describe('Customers', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let baseUrl: string;
  let token: string;
  let tenantId: string;

  beforeAll(async () => {
    prepareTestDatabase();
    const moduleRef = await Test.createTestingModule({
      imports: [
        PassportModule,
        JwtModule.register({ secret: JWT_SECRET, signOptions: { expiresIn: '1h' } }),
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true, load: [() => ({ JWT_SECRET })] }),
      ],
      controllers: [CustomersController, ContractsController, JameyasController],
      providers: [
        PrismaService,
        CustomersService,
        ContractsService,
        JameyasService,
        JameyaPaymentsService,
        JameyaPayoutsService,
        JwtStrategy,
        { provide: StorageService, useValue: {} },
        { provide: ShareLinksService, useValue: { getOrCreate: async () => ({ code: 'code' }) } },
        { provide: APP_GUARD, useClass: JwtAuthGuard },
        { provide: APP_GUARD, useClass: RolesGuard },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
    await app.listen(0);
    baseUrl = await app.getUrl();
    prisma = app.get(PrismaService);
  }, 120_000);

  beforeEach(async () => {
    const suffix = randomUUID();
    const tenant = await prisma.tenant.create({
      data: {
        name: `Shop ${suffix}`,
        slug: `shop-${suffix}`,
        subscriptionExpiresOn: addUtcDays(getUtcToday(), 30),
        jameyaEnabled: true,
      },
    });
    tenantId = tenant.id;
    const user = await prisma.user.create({
      data: { tenantId, name: 'Admin', email: `admin-${suffix}@example.com`, passwordHash: 'x', role: Role.ADMIN },
    });
    token = await app
      .get(JwtService)
      .signAsync({ sub: user.id, tenantId, role: Role.ADMIN, email: user.email, name: user.name });
  });

  afterAll(async () => {
    await app.close();
  });

  function request(method: string, path: string, body?: unknown): Promise<Response> {
    return fetch(`${baseUrl}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  async function createCustomer(
    name: string,
    phone: string,
    kind?: 'CONTRACT' | 'JAMEYA',
  ): Promise<{ id: string; name: string; phone: string; kind: string }> {
    const response = await request('POST', '/customers', { name, phone, kind });
    expect(response.status).toBe(201);
    return response.json();
  }

  async function createContract(customerId: string): Promise<Response> {
    return request('POST', '/contracts', {
      customerId,
      productName: 'Phone',
      productPrice: 120_000,
      downPayment: 0,
      calculationMethod: 'FIXED_COUNT',
      installmentCount: 12,
      recurrenceType: RecurrenceType.MONTHLY,
      startDate: isoDate(getUtcToday()),
      firstPaymentDate: isoDate(addUtcDays(getUtcToday(), 30)),
    });
  }

  async function addToActiveJameya(customerId: string): Promise<void> {
    const jameya = await prisma.jameya.create({
      data: {
        tenantId,
        name: 'Family',
        shareAmount: 100_000,
        shareCount: 2,
        recurrenceType: RecurrenceType.MONTHLY,
        firstDueDate: getUtcToday(),
        status: JameyaStatus.ACTIVE,
      },
    });
    const cycle = await prisma.jameyaCycle.create({
      data: { tenantId, jameyaId: jameya.id, sequence: 1, dueDate: getUtcToday(), lateAfter: getUtcToday() },
    });
    await prisma.jameyaShare.create({
      data: { tenantId, jameyaId: jameya.id, cycleId: cycle.id, customerId, contribution: 100_000 },
    });
  }

  it('saves the name and phone without direction marks, extra spaces or Arabic digits', async () => {
    const pasted = await createCustomer('  اسامه   محمود ناصف ', PHONE_FROM_CONTACTS);
    expect(pasted).toMatchObject({ name: 'اسامه محمود ناصف', phone: '01026099476' });

    const arabicDigits = await createCustomer('روماني', '‭٠١٢١ ٠٠٩٦٧٣٤‬');
    expect(arabicDigits.phone).toBe('01210096734');

    const edited = await request('PATCH', `/customers/${pasted.id}`, { phone: '+20 106 5626885' });
    expect(await edited.json()).toMatchObject({ phone: '+201065626885' });
  });

  it('rejects a phone with no digits', async () => {
    const response = await request('POST', '/customers', { name: 'No phone', phone: '‭ ‬' });
    expect(response.status).toBe(400);
  });

  it('finds a customer by phone however the search is typed', async () => {
    const customer = await createCustomer('Ibrahim', '01120083400');
    for (const search of ['0112 008', '‭٠١١٢٠٠٨‬']) {
      const response = await request('GET', `/customers?q=${encodeURIComponent(search)}`);
      const body = await response.json();
      expect(body.data.map((item: { id: string }) => item.id)).toEqual([customer.id]);
    }
  });

  it('lists active and deleted customers with the same phone or name as duplicates', async () => {
    const samePhone = await createCustomer('Fares', '01001233906');
    const sameName = await createCustomer('Ziad Metwally', '01000009352');
    await createCustomer('Someone else', '01099999999');
    await prisma.customer.update({ where: { id: samePhone.id }, data: { status: CustomerStatus.DELETED } });

    const query = new URLSearchParams({ phone: '‭0100 1233906‬', name: '  ziad  metwally ' });
    const response = await request('GET', `/customers/duplicates?${query.toString()}`);
    expect(response.status).toBe(200);
    const matches = await response.json();
    expect(matches).toEqual([
      { id: sameName.id, name: 'Ziad Metwally', phone: '01000009352', status: CustomerStatus.ACTIVE },
      { id: samePhone.id, name: 'Fares', phone: '01001233906', status: CustomerStatus.DELETED },
    ]);

    const empty = await request('GET', '/customers/duplicates');
    expect(await empty.json()).toEqual([]);
  });

  it('does not delete a customer with an active contract and explains why', async () => {
    const customer = await createCustomer('Fares', '01001233906');
    expect((await createContract(customer.id)).status).toBe(201);

    const response = await request('DELETE', `/customers/${customer.id}`);
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ code: 'CUSTOMER_IN_USE' });
    expect((await prisma.customer.findUniqueOrThrow({ where: { id: customer.id } })).status).toBe(CustomerStatus.ACTIVE);
  });

  it('does not delete a customer who is in an active jameya', async () => {
    const customer = await createCustomer('Mahmoud', '01000000001');
    await addToActiveJameya(customer.id);

    const response = await request('DELETE', `/customers/${customer.id}`);
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ code: 'CUSTOMER_IN_USE' });
  });

  it('deletes a customer whose contracts are all closed, then restores them', async () => {
    const customer = await createCustomer('Fatma', '01000000002');
    const contract = await (await createContract(customer.id)).json();
    expect((await request('PATCH', `/contracts/${contract.id}/status`, { status: 'CANCELLED' })).status).toBe(200);

    expect((await request('DELETE', `/customers/${customer.id}`)).status).toBe(204);
    expect((await prisma.customer.findUniqueOrThrow({ where: { id: customer.id } })).status).toBe(CustomerStatus.DELETED);

    const restored = await request('PATCH', `/customers/${customer.id}/restore`);
    expect(restored.status).toBe(200);
    expect(await restored.json()).toMatchObject({ id: customer.id, status: CustomerStatus.ACTIVE });
  });

  it('does not start a contract for a deleted customer', async () => {
    const customer = await createCustomer('Deleted', '01000000003');
    await prisma.customer.update({ where: { id: customer.id }, data: { status: CustomerStatus.DELETED } });

    expect((await createContract(customer.id)).status).toBe(404);
  });

  it('cancels only an active contract', async () => {
    const customer = await createCustomer('Hossam', '01000006787');
    const contract = await (await createContract(customer.id)).json();
    await prisma.contract.update({ where: { id: contract.id }, data: { status: ContractStatus.COMPLETED } });

    const response = await request('PATCH', `/contracts/${contract.id}/status`, { status: 'CANCELLED' });
    expect(response.status).toBe(409);
    expect((await prisma.contract.findUniqueOrThrow({ where: { id: contract.id } })).status).toBe(
      ContractStatus.COMPLETED,
    );
  });

  it('searches contracts by product, tag, customer name or customer phone', async () => {
    const ziad = await createCustomer('زياد متولي الشوري', '01000009352');
    const fares = await createCustomer('Fares', '01001233906');
    const ziadContract = await (await createContract(ziad.id)).json();
    const faresContract = await (await createContract(fares.id)).json();
    await prisma.contract.update({ where: { id: ziadContract.id }, data: { productName: 'ايفون 16 برو ماكس' } });
    await prisma.contract.update({ where: { id: faresContract.id }, data: { productName: 'Samsung', tag: 'Gold plan' } });

    const search = async (text: string, extra = '') => {
      const response = await request('GET', `/contracts?q=${encodeURIComponent(text)}${extra}`);
      expect(response.status).toBe(200);
      return (await response.json()).data.map((item: { id: string }) => item.id);
    };

    expect(await search('16 برو')).toEqual([ziadContract.id]);
    expect(await search('gold')).toEqual([faresContract.id]);
    expect(await search('  زياد ')).toEqual([ziadContract.id]);
    expect(await search('‭٠١٠٠١ ٢٣٣‬')).toEqual([faresContract.id]);
    expect(await search('Samsung', '&status=CANCELLED')).toEqual([]);
    expect(await search('nothing like this')).toEqual([]);
  });

  function createJameya(customerIds: string[]): Promise<Response> {
    return request('POST', '/jameyas', {
      name: 'Family',
      shareAmount: 100_000,
      recurrenceType: RecurrenceType.MONTHLY,
      firstDueDate: isoDate(getUtcToday()),
      graceDays: 2,
      customerIds,
    });
  }

  it('keeps contract customers and jameya members in separate lists and duplicate checks', async () => {
    const buyer = await createCustomer('Same Name', '01055550001');
    const member = await createCustomer('Same Name', '01055550001', 'JAMEYA');
    expect(buyer.kind).toBe('CONTRACT');
    expect(member.kind).toBe('JAMEYA');

    const ids = async (path: string) =>
      (await (await request('GET', path)).json()).data.map((item: { id: string }) => item.id);
    expect(await ids('/customers?kind=CONTRACT')).toEqual([buyer.id]);
    expect(await ids('/customers?kind=JAMEYA')).toEqual([member.id]);
    expect((await ids('/customers')).sort()).toEqual([buyer.id, member.id].sort());

    const duplicates = async (kind: string) =>
      (await (await request('GET', `/customers/duplicates?phone=01055550001&kind=${kind}`)).json()).map(
        (item: { id: string }) => item.id,
      );
    expect(await duplicates('CONTRACT')).toEqual([buyer.id]);
    expect(await duplicates('JAMEYA')).toEqual([member.id]);

    const edit = await request('PATCH', `/customers/${buyer.id}`, { kind: 'JAMEYA' });
    expect(edit.status).toBe(400);
  });

  it('does not mix the two: a contract customer cannot join a jameya and a jameya member cannot take a contract', async () => {
    const buyer = await createCustomer('Buyer', '01055550002');
    const member = await createCustomer('Member', '01055550003', 'JAMEYA');
    const other = await createCustomer('Other member', '01055550004', 'JAMEYA');
    expect((await createContract(buyer.id)).status).toBe(201);
    expect((await createJameya([member.id, other.id])).status).toBe(201);

    const joining = await createJameya([buyer.id, member.id]);
    expect(joining.status).toBe(400);
    expect((await joining.json()).message).toContain('contract customer cannot join a jameya');

    const taking = await createContract(member.id);
    expect(taking.status).toBe(400);
    expect((await taking.json()).message).toContain('jameya member cannot take a contract');
  });

  it('turns a new person without history into the kind of the first thing they join, as older apps create them', async () => {
    const fromOldJameyaForm = await createCustomer('Old app member', '01055550005');
    const second = await createCustomer('Second member', '01055550006', 'JAMEYA');
    expect((await createJameya([fromOldJameyaForm.id, second.id])).status).toBe(201);
    expect((await prisma.customer.findUniqueOrThrow({ where: { id: fromOldJameyaForm.id } })).kind).toBe('JAMEYA');

    const unusedMember = await createCustomer('Unused member', '01055550007', 'JAMEYA');
    expect((await createContract(unusedMember.id)).status).toBe(201);
    expect((await prisma.customer.findUniqueOrThrow({ where: { id: unusedMember.id } })).kind).toBe('CONTRACT');
  });

  it('keeps every customer route inside its own shop', async () => {
    const customer = await createCustomer('Mine', '01000000004');
    const otherShop = await prisma.tenant.create({
      data: { name: 'Other', slug: `other-${randomUUID()}`, subscriptionExpiresOn: addUtcDays(getUtcToday(), 30) },
    });
    const stranger = await prisma.customer.create({
      data: { tenantId: otherShop.id, name: 'Mine', phone: '01000000004', status: CustomerStatus.DELETED },
    });

    const duplicates = await (await request('GET', '/customers/duplicates?phone=01000000004')).json();
    expect(duplicates.map((item: { id: string }) => item.id)).toEqual([customer.id]);
    expect((await request('PATCH', `/customers/${stranger.id}/restore`)).status).toBe(404);
  });
});
