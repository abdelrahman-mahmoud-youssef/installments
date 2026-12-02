import { CalculationMethod, PrismaClient, RecurrenceType } from '@prisma/client';
import { execSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { prepareTestDatabase } from '../../test-support/test-database';

const KIND_MIGRATION = '20261203090000_customer_kind';
const PRISMA_DIRECTORY = join(__dirname, '..', '..', '..', 'prisma');
const DATABASE = 'installment_customer_kind_test';
const JAMEYA_TABLES = ['JameyaShare', 'JameyaDue', 'JameyaPayment', 'JameyaPayout'] as const;

interface SeededCustomer {
  id: string;
  publicId: string;
}

function databaseUrl(baseUrl: string, name: string): string {
  const url = new URL(baseUrl);
  url.pathname = `/${name}`;
  return url.toString();
}

function deployMigrations(url: string, includeKind: boolean): void {
  const folder = mkdtempSync(join(tmpdir(), 'customer-kind-migration-'));
  try {
    cpSync(join(PRISMA_DIRECTORY, 'schema.prisma'), join(folder, 'schema.prisma'));
    for (const entry of readdirSync(join(PRISMA_DIRECTORY, 'migrations'))) {
      if (includeKind || entry !== KIND_MIGRATION) {
        cpSync(join(PRISMA_DIRECTORY, 'migrations', entry), join(folder, 'migrations', entry), { recursive: true });
      }
    }
    execSync(`npx prisma migrate deploy --schema "${join(folder, 'schema.prisma')}"`, {
      env: { ...process.env, DATABASE_URL: url },
      stdio: 'pipe',
    });
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

async function insertLegacyCustomer(
  client: PrismaClient,
  tenantId: string,
  name: string,
  options: { deleted?: boolean; telegramChatId?: string } = {},
): Promise<SeededCustomer> {
  const customer = { id: randomUUID(), publicId: randomUUID() };
  await client.$executeRaw`
    INSERT INTO "Customer" ("id", "tenantId", "publicId", "name", "phone", "notes", "photoUrl", "telegramChatId", "status", "updatedAt")
    VALUES (${customer.id}, ${tenantId}, ${customer.publicId}, ${name}, '01000000000', ${`${name} notes`},
      ${`/uploads/${name}.jpg`}, ${options.telegramChatId ?? null},
      ${options.deleted ? 'DELETED' : 'ACTIVE'}::"CustomerStatus", now())`;
  return customer;
}

async function createContract(client: PrismaClient, tenantId: string, customerId: string): Promise<void> {
  await client.contract.create({
    data: {
      tenantId,
      customerId,
      productName: 'Phone',
      productPrice: 120_000,
      downPayment: 0,
      totalAmount: 120_000,
      calculationMethod: CalculationMethod.FIXED_COUNT,
      installmentCount: 1,
      recurrenceType: RecurrenceType.MONTHLY,
      startDate: new Date('2026-09-01'),
      firstPaymentDate: new Date('2026-10-01'),
    },
  });
}

async function createJameya(client: PrismaClient, tenantId: string, memberIds: string[]): Promise<void> {
  const jameya = await client.jameya.create({
    data: {
      tenantId,
      name: 'Family',
      shareAmount: 100_000,
      shareCount: memberIds.length,
      recurrenceType: RecurrenceType.MONTHLY,
      firstDueDate: new Date('2026-09-01'),
    },
  });
  for (const [index, customerId] of memberIds.entries()) {
    const cycle = await client.jameyaCycle.create({
      data: {
        tenantId,
        jameyaId: jameya.id,
        sequence: index + 1,
        dueDate: new Date(Date.UTC(2026, 8 + index, 1)),
        lateAfter: new Date(Date.UTC(2026, 8 + index, 1)),
      },
    });
    await client.jameyaShare.create({
      data: { tenantId, jameyaId: jameya.id, cycleId: cycle.id, customerId, contribution: 100_000 },
    });
    await client.jameyaDue.create({
      data: { tenantId, jameyaId: jameya.id, cycleId: cycle.id, customerId, amount: 100_000, paidAmount: 100_000 },
    });
    await client.jameyaPayment.create({
      data: { tenantId, jameyaId: jameya.id, customerId, amount: 100_000, balanceAfter: 0, clientRequestId: randomUUID() },
    });
    await client.jameyaPayout.create({
      data: {
        tenantId,
        jameyaId: jameya.id,
        cycleId: cycle.id,
        customerId,
        amount: 100_000,
        collectedAmount: 100_000,
        coveredAmount: 0,
        clientRequestId: randomUUID(),
      },
    });
  }
}

async function jameyaRowCount(client: PrismaClient, table: (typeof JAMEYA_TABLES)[number], customerId: string) {
  const [row] = await client.$queryRawUnsafe<{ count: number }[]>(
    `SELECT COUNT(*)::int AS count FROM "${table}" WHERE "customerId" = $1`,
    customerId,
  );
  return row.count;
}

async function tableCounts(client: PrismaClient): Promise<Record<string, number>> {
  const tables = await client.$queryRawUnsafe<{ table_name: string }[]>(
    `SELECT table_name FROM information_schema.tables
     WHERE table_schema = 'public' AND table_type = 'BASE TABLE' AND table_name <> '_prisma_migrations'`,
  );
  const counts: Record<string, number> = {};
  for (const { table_name: table } of tables) {
    const [row] = await client.$queryRawUnsafe<{ count: number }[]>(`SELECT COUNT(*)::int AS count FROM "${table}"`);
    counts[table] = row.count;
  }
  return counts;
}

describe('Migration that separates jameya members from contract customers', () => {
  const baseUrl = prepareTestDatabase();
  const admin = new PrismaClient({ datasources: { db: { url: baseUrl } } });
  const url = databaseUrl(baseUrl, DATABASE);

  beforeAll(async () => {
    await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${DATABASE}" WITH (FORCE)`);
    await admin.$executeRawUnsafe(`CREATE DATABASE "${DATABASE}"`);
  }, 60_000);

  afterAll(async () => {
    await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${DATABASE}" WITH (FORCE)`);
    await admin.$disconnect();
  });

  it('gives every person one kind and moves the jameya side of people in both onto a new member', async () => {
    deployMigrations(url, false);
    const client = new PrismaClient({ datasources: { db: { url } } });
    try {
      const tenant = await client.tenant.create({
        data: { name: 'Shop', slug: `shop-${randomUUID()}`, subscriptionExpiresOn: new Date('2027-01-01') },
      });
      const contractOnly = await insertLegacyCustomer(client, tenant.id, 'contract-only');
      const jameyaOnly = await insertLegacyCustomer(client, tenant.id, 'jameya-only');
      const both = await insertLegacyCustomer(client, tenant.id, 'both', { telegramChatId: 'chat-1' });
      const neither = await insertLegacyCustomer(client, tenant.id, 'neither');
      const deletedMember = await insertLegacyCustomer(client, tenant.id, 'deleted-member', { deleted: true });
      await createContract(client, tenant.id, contractOnly.id);
      await createContract(client, tenant.id, both.id);
      await createJameya(client, tenant.id, [jameyaOnly.id, both.id, deletedMember.id]);
      await client.customerNotificationLog.create({ data: { tenantId: tenant.id, customerId: both.id, success: true } });
      const countsBefore = await tableCounts(client);

      deployMigrations(url, true);

      const customers = await client.customer.findMany({
        where: { tenantId: tenant.id },
        include: { _count: { select: { contracts: true, jameyaShares: true, notificationLogs: true } } },
      });
      const byId = new Map(customers.map((customer) => [customer.id, customer]));

      expect(byId.get(contractOnly.id)?.kind).toBe('CONTRACT');
      expect(byId.get(neither.id)?.kind).toBe('CONTRACT');
      expect(byId.get(jameyaOnly.id)?.kind).toBe('JAMEYA');
      expect(byId.get(deletedMember.id)).toMatchObject({ kind: 'JAMEYA', status: 'DELETED' });

      const original = byId.get(both.id);
      expect(original).toMatchObject({ kind: 'CONTRACT', publicId: both.publicId, telegramChatId: 'chat-1' });
      expect(original?._count).toEqual({ contracts: 1, jameyaShares: 0, notificationLogs: 1 });
      for (const table of JAMEYA_TABLES) {
        expect(await jameyaRowCount(client, table, both.id)).toBe(0);
      }

      const copies = customers.filter((customer) => customer.name === 'both' && customer.id !== both.id);
      expect(copies).toHaveLength(1);
      const [copy] = copies;
      expect(copy).toMatchObject({
        kind: 'JAMEYA',
        status: 'ACTIVE',
        phone: '01000000000',
        notes: 'both notes',
        photoUrl: '/uploads/both.jpg',
        telegramChatId: null,
      });
      expect(copy.publicId).not.toBe(both.publicId);
      for (const table of JAMEYA_TABLES) {
        expect(await jameyaRowCount(client, table, copy.id)).toBe(1);
      }

      const everyoneWithBoth = customers.filter(
        (customer) => customer._count.contracts > 0 && customer._count.jameyaShares > 0,
      );
      expect(everyoneWithBoth).toEqual([]);
      for (const customer of customers) {
        if (customer._count.contracts > 0) {
          expect(customer.kind).toBe('CONTRACT');
        }
        if (customer._count.jameyaShares > 0) {
          expect(customer.kind).toBe('JAMEYA');
        }
      }

      const countsAfter = await tableCounts(client);
      expect(countsAfter).toEqual({ ...countsBefore, Customer: countsBefore.Customer + 1 });
    } finally {
      await client.$disconnect();
    }
  }, 180_000);
});
