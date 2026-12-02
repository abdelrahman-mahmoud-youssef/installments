import { PrismaClient } from '@prisma/client';
import { execSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { prepareTestDatabase } from '../../test-support/test-database';
import { PRESET_ACCESS, toAccessColumns } from './staff-access';

const ACCESS_MIGRATION = '20261204090000_staff_access';
const PRISMA_DIRECTORY = join(__dirname, '..', '..', '..', 'prisma');
const DATABASE = 'installment_staff_access_test';

function databaseUrl(baseUrl: string, name: string): string {
  const url = new URL(baseUrl);
  url.pathname = `/${name}`;
  return url.toString();
}

function deployMigrations(url: string, includeAccess: boolean): void {
  const folder = mkdtempSync(join(tmpdir(), 'staff-access-migration-'));
  try {
    cpSync(join(PRISMA_DIRECTORY, 'schema.prisma'), join(folder, 'schema.prisma'));
    for (const entry of readdirSync(join(PRISMA_DIRECTORY, 'migrations'))) {
      if (includeAccess || entry !== ACCESS_MIGRATION) {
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

async function insertLegacyUser(
  client: PrismaClient,
  tenantId: string,
  role: 'ADMIN' | 'STAFF',
  walletAccess: 'NONE' | 'ALL' | 'SELECTED',
): Promise<string> {
  const id = randomUUID();
  await client.$executeRaw`
    INSERT INTO "User" ("id", "tenantId", "name", "email", "passwordHash", "role", "walletAccess")
    VALUES (${id}, ${tenantId}, ${role}, ${`${id}@example.com`}, 'x', ${role}::"Role", ${walletAccess}::"WalletAccess")`;
  return id;
}

describe('Migration that gives existing staff their access', () => {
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

  it("gives every staff member today's access and leaves admins without a row", async () => {
    deployMigrations(url, false);
    const client = new PrismaClient({ datasources: { db: { url } } });
    try {
      const tenant = await client.tenant.create({
        data: { name: 'Shop', slug: `shop-${randomUUID()}`, subscriptionExpiresOn: new Date('2027-01-01') },
      });
      const owner = await insertLegacyUser(client, tenant.id, 'ADMIN', 'NONE');
      const withoutWallets = await insertLegacyUser(client, tenant.id, 'STAFF', 'NONE');
      const allWallets = await insertLegacyUser(client, tenant.id, 'STAFF', 'ALL');
      const someWallets = await insertLegacyUser(client, tenant.id, 'STAFF', 'SELECTED');

      deployMigrations(url, true);

      const rows = await client.staffAccess.findMany();
      const byUser = new Map(rows.map((row) => [row.userId, row]));
      expect(byUser.has(owner)).toBe(false);
      expect(rows).toHaveLength(3);

      const full = toAccessColumns(PRESET_ACCESS.full);
      expect(byUser.get(allWallets)).toMatchObject({ ...full, preset: 'full', tenantId: tenant.id });
      expect(byUser.get(someWallets)).toMatchObject({ ...full, preset: 'full' });
      expect(byUser.get(withoutWallets)).toMatchObject({ ...full, wallets: 'HIDDEN', preset: null });

      const users = await client.user.findMany({ where: { id: { in: [allWallets, someWallets, withoutWallets] } } });
      expect(Object.fromEntries(users.map((user) => [user.id, user.walletAccess]))).toEqual({
        [allWallets]: 'ALL',
        [someWallets]: 'SELECTED',
        [withoutWallets]: 'NONE',
      });

      await expect(
        client.$executeRaw`UPDATE "StaffAccess" SET "reports" = 'ACT' WHERE "userId" = ${allWallets}`,
      ).rejects.toThrow();
    } finally {
      await client.$disconnect();
    }
  }, 180_000);
});
