import { JameyaStatus } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { addUtcDays, getUtcToday } from '../../common/date/utc-date';
import { JameyaHttpApp, JameyaTestShop, startJameyaHttpApp } from '../../test-support/jameya-http-app';

interface DetailMember {
  customerId: string;
  remainingAmount: number;
  dueNowAmount: number;
  lateAmount: number;
  lateDueCount: number;
  reminderMessage: string | null;
}

interface Detail {
  id: string;
  status: JameyaStatus;
  cycles: { id: string }[];
  members: DetailMember[];
  dues: { isLate: boolean }[];
}

describe('Cancelling a jameya', () => {
  let harness: JameyaHttpApp;
  const today = getUtcToday();

  beforeAll(async () => {
    harness = await startJameyaHttpApp();
  }, 120_000);

  afterAll(async () => {
    await harness.app.close();
  });

  async function createLateJameya(shop: JameyaTestShop): Promise<Detail> {
    const response = await harness.request(shop.adminToken, 'POST', '/jameyas', {
      name: 'Family',
      shareAmount: 100_000,
      recurrenceType: 'MONTHLY',
      firstDueDate: addUtcDays(today, -10).toISOString().slice(0, 10),
      graceDays: 2,
      customerIds: shop.customerIds,
    });
    expect(response.status).toBe(201);
    return response.json();
  }

  function cancel(token: string, jameyaId: string, status = 'CANCELLED'): Promise<Response> {
    return harness.request(token, 'PATCH', `/jameyas/${jameyaId}/status`, { status });
  }

  it('lets an admin cancel an active jameya and stops treating it as running', async () => {
    const shop = await harness.createShop({ jameyaEnabled: true, memberCount: 3 });
    const before = await createLateJameya(shop);
    expect(before.dues.some((due) => due.isLate)).toBe(true);
    expect(before.members.every((member) => member.reminderMessage !== null)).toBe(true);

    const response = await cancel(shop.adminToken, before.id);
    expect(response.status).toBe(200);
    const after: Detail = await response.json();

    expect(after.status).toBe(JameyaStatus.CANCELLED);
    expect(after.dues.every((due) => !due.isLate)).toBe(true);
    for (const member of after.members) {
      const earlier = before.members.find((item) => item.customerId === member.customerId);
      expect(member).toMatchObject({ reminderMessage: null, dueNowAmount: 0, lateAmount: 0, lateDueCount: 0 });
      expect(member.remainingAmount).toBe(earlier?.remainingAmount);
    }

    const list = await (await harness.request(shop.adminToken, 'GET', '/jameyas?status=CANCELLED')).json();
    expect(list.data).toEqual([expect.objectContaining({ id: before.id, lateDueCount: 0, nextCycle: null })]);
    const active = await (await harness.request(shop.adminToken, 'GET', '/jameyas?status=ACTIVE')).json();
    expect(active.data).toEqual([]);

    const standing = await (
      await harness.request(shop.adminToken, 'GET', `/jameyas?customerId=${shop.customerIds[0]}`)
    ).json();
    expect(standing.data[0].member).toMatchObject({ lateAmount: 0 });
  });

  it('refuses payments, payouts and a second cancel once cancelled', async () => {
    const shop = await harness.createShop({ jameyaEnabled: true, memberCount: 2 });
    const jameya = await createLateJameya(shop);
    expect((await cancel(shop.adminToken, jameya.id)).status).toBe(200);

    const payment = await harness.request(shop.adminToken, 'POST', `/jameyas/${jameya.id}/payments`, {
      customerId: shop.customerIds[0],
      amount: 100_000,
      clientRequestId: randomUUID(),
    });
    expect(payment.status).toBe(400);

    const payout = await harness.request(
      shop.adminToken,
      'POST',
      `/jameyas/${jameya.id}/cycles/${jameya.cycles[0].id}/payouts`,
      { customerId: shop.customerIds[0], amount: 100_000, clientRequestId: randomUUID() },
    );
    expect(payout.status).toBe(400);

    expect((await cancel(shop.adminToken, jameya.id)).status).toBe(409);
  });

  it('does not cancel a completed jameya', async () => {
    const shop = await harness.createShop({ jameyaEnabled: true, memberCount: 2 });
    const jameya = await createLateJameya(shop);
    await harness.prisma.jameya.update({ where: { id: jameya.id }, data: { status: JameyaStatus.COMPLETED } });

    expect((await cancel(shop.adminToken, jameya.id)).status).toBe(409);
    const stored = await harness.prisma.jameya.findUniqueOrThrow({ where: { id: jameya.id } });
    expect(stored.status).toBe(JameyaStatus.COMPLETED);
  });

  it('only accepts CANCELLED, only from an admin, only in the same shop and only when jameyas are on', async () => {
    const shop = await harness.createShop({ jameyaEnabled: true, memberCount: 2 });
    const jameya = await createLateJameya(shop);

    expect((await cancel(shop.adminToken, jameya.id, 'ACTIVE')).status).toBe(400);
    expect((await cancel(shop.staffToken, jameya.id)).status).toBe(403);

    const otherShop = await harness.createShop({ jameyaEnabled: true, memberCount: 2 });
    expect((await cancel(otherShop.adminToken, jameya.id)).status).toBe(404);

    await harness.prisma.tenant.update({ where: { id: shop.tenantId }, data: { jameyaEnabled: false } });
    expect((await cancel(shop.adminToken, jameya.id)).status).toBe(403);

    const stored = await harness.prisma.jameya.findUniqueOrThrow({ where: { id: jameya.id } });
    expect(stored.status).toBe(JameyaStatus.ACTIVE);
  });
});
