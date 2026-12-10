import { getQueueToken } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { CalculationMethod, NotificationLanguage, RecurrenceType } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { addUtcDays, getUtcToday } from '../../common/date/utc-date';
import { PrismaService } from '../../prisma/prisma.service';
import { prepareTestDatabase } from '../../test-support/test-database';
import { PushService } from '../push/push.service';
import { ShareLinksService } from '../share-links/share-links.service';
import { TelegramService } from '../telegram/telegram.service';
import { WhatsappService } from '../whatsapp/whatsapp.service';
import { REMINDERS_QUEUE, RemindersService } from './reminders.service';

const INSTALLMENT_AMOUNT = 50_000;

describe('Customer reminders', () => {
  let prisma: PrismaService;
  let reminders: RemindersService;
  const sendTelegramMessage = jest.fn().mockResolvedValue(undefined);
  const today = getUtcToday();

  beforeAll(async () => {
    prepareTestDatabase();
    const moduleRef = await Test.createTestingModule({
      providers: [
        PrismaService,
        RemindersService,
        { provide: getQueueToken(REMINDERS_QUEUE), useValue: { add: jest.fn() } },
        { provide: ConfigService, useValue: { get: () => undefined, getOrThrow: () => 8 } },
        { provide: TelegramService, useValue: { sendMessage: sendTelegramMessage } },
        { provide: WhatsappService, useValue: {} },
        { provide: ShareLinksService, useValue: {} },
        { provide: PushService, useValue: {} },
      ],
    }).compile();
    prisma = moduleRef.get(PrismaService);
    reminders = moduleRef.get(RemindersService);
  }, 120_000);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function createCustomerDueToday(): Promise<string> {
    const suffix = randomUUID();
    const chatId = `customer-chat-${suffix}`;
    const tenant = await prisma.tenant.create({
      data: {
        name: `Shop ${suffix}`,
        slug: `shop-${suffix}`,
        subscriptionExpiresOn: addUtcDays(today, 30),
        telegramBotToken: `token-${suffix}`,
        telegramBotUsername: `bot_${suffix}`,
        notificationLanguage: NotificationLanguage.EN,
      },
    });
    const customer = await prisma.customer.create({
      data: {
        tenantId: tenant.id,
        name: 'Ahmed',
        phone: '01000000000',
        telegramChatId: chatId,
        telegramNotificationsEnabled: true,
      },
    });
    await prisma.contract.create({
      data: {
        tenantId: tenant.id,
        customerId: customer.id,
        productName: 'Phone',
        productPrice: INSTALLMENT_AMOUNT,
        downPayment: 0,
        totalAmount: INSTALLMENT_AMOUNT,
        calculationMethod: CalculationMethod.FIXED_COUNT,
        installmentCount: 1,
        recurrenceType: RecurrenceType.MONTHLY,
        startDate: today,
        firstPaymentDate: today,
        installments: { create: [{ tenantId: tenant.id, sequence: 1, dueDate: today, amount: INSTALLMENT_AMOUNT }] },
      },
    });
    return chatId;
  }

  function messagesTo(chatId: string): number {
    return sendTelegramMessage.mock.calls.filter(([, recipient]) => recipient === chatId).length;
  }

  it('reminds a customer once even when the daily job runs twice', async () => {
    const chatId = await createCustomerDueToday();

    await reminders.sendCustomerReminders();
    await reminders.sendCustomerReminders();

    expect(messagesTo(chatId)).toBe(1);
  });

  it('tries again later the same day when the first reminder failed', async () => {
    const chatId = await createCustomerDueToday();
    let hasFailedOnce = false;
    sendTelegramMessage.mockImplementation(async (_token: string, recipient: string) => {
      if (recipient === chatId && !hasFailedOnce) {
        hasFailedOnce = true;
        throw new Error('Telegram is down');
      }
    });

    await reminders.sendCustomerReminders();
    await reminders.sendCustomerReminders();
    await reminders.sendCustomerReminders();

    expect(messagesTo(chatId)).toBe(2);
  });
});
