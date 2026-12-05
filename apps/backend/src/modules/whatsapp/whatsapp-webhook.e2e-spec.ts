import { ConfigService } from '@nestjs/config';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { createHmac, randomInt, randomUUID } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { prepareTestDatabase } from '../../test-support/test-database';
import { WhatsappWebhookController } from './whatsapp-webhook.controller';
import { WhatsappService } from './whatsapp.service';

const APP_SECRET = 'meta-app-secret';

const SETTINGS: Record<string, string> = {
  WHATSAPP_APP_SECRET: APP_SECRET,
  WHATSAPP_PHONE_NUMBER_ID: 'phone-number-id',
  WHATSAPP_ACCESS_TOKEN: 'access-token',
};

interface WebhookInstance {
  prisma: PrismaService;
  sendTextMessage: jest.Mock;
  deliver: (messageId: string, from: string) => Promise<Response>;
  stop: () => Promise<void>;
}

const runningApps = new Set<NestExpressApplication>();

async function startWebhookInstance(): Promise<WebhookInstance> {
  const sendTextMessage = jest.fn().mockResolvedValue(undefined);
  const moduleRef = await Test.createTestingModule({
    controllers: [WhatsappWebhookController],
    providers: [
      PrismaService,
      { provide: ConfigService, useValue: { get: (key: string) => SETTINGS[key] } },
      { provide: WhatsappService, useValue: { sendTextMessage } },
    ],
  }).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({ rawBody: true, logger: false });
  app.useBodyParser('json', { limit: '10mb' });
  await app.listen(0);
  runningApps.add(app);
  const url = `${await app.getUrl()}/whatsapp/webhook`;

  const deliver = (messageId: string, from: string) => {
    const body = JSON.stringify({
      entry: [{ changes: [{ value: { messages: [{ id: messageId, from, type: 'text', text: { body: 'hello' } }] } }] }],
    });
    const signature = `sha256=${createHmac('sha256', APP_SECRET).update(body).digest('hex')}`;
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': signature },
      body,
    });
  };

  const stop = async () => {
    runningApps.delete(app);
    await app.close();
  };

  return { prisma: app.get(PrismaService), sendTextMessage, deliver, stop };
}

function randomPhone(): string {
  return `2010${randomInt(10_000_000, 100_000_000)}`;
}

function randomMessageId(): string {
  return `wamid.${randomUUID()}`;
}

describe('WhatsappWebhookController auto-reply', () => {
  beforeAll(() => {
    prepareTestDatabase();
  }, 120_000);

  afterEach(async () => {
    await Promise.all([...runningApps].map((app) => app.close()));
    runningApps.clear();
  });

  it('does not reply again when Meta re-delivers a message it already sent', async () => {
    const instance = await startWebhookInstance();
    const phone = randomPhone();
    const messageId = randomMessageId();

    await instance.deliver(messageId, phone);
    await instance.prisma.whatsappAutoReply.update({
      where: { phone },
      data: { repliedAt: new Date('2000-01-01') },
    });
    const redelivery = await instance.deliver(messageId, phone);

    expect(redelivery.status).toBe(200);
    expect(instance.sendTextMessage).toHaveBeenCalledTimes(1);
    expect(await instance.prisma.whatsappMessage.count({ where: { messageId } })).toBe(1);

    await instance.deliver(randomMessageId(), phone);

    expect(instance.sendTextMessage).toHaveBeenCalledTimes(2);
  });

  it('keeps the reply cooldown for a sender after the service restarts', async () => {
    const phone = randomPhone();
    const firstInstance = await startWebhookInstance();
    await firstInstance.deliver(randomMessageId(), phone);
    await firstInstance.stop();

    const restartedInstance = await startWebhookInstance();
    await restartedInstance.deliver(randomMessageId(), phone);

    expect(firstInstance.sendTextMessage).toHaveBeenCalledTimes(1);
    expect(restartedInstance.sendTextMessage).not.toHaveBeenCalled();
  });

  it('replies once when two instances receive messages from the same sender together', async () => {
    const phone = randomPhone();
    const [firstInstance, secondInstance] = await Promise.all([startWebhookInstance(), startWebhookInstance()]);

    await Promise.all([
      firstInstance.deliver(randomMessageId(), phone),
      secondInstance.deliver(randomMessageId(), phone),
    ]);

    expect(firstInstance.sendTextMessage.mock.calls.length + secondInstance.sendTextMessage.mock.calls.length).toBe(1);
  });
});
