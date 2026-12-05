import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { Public } from '../../common/decorators/public.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { WhatsappSignatureGuard } from './whatsapp-signature.guard';
import { WhatsappService } from './whatsapp.service';

const AUTO_REPLY_COOLDOWN_MS = 60_000;

const AUTO_REPLY_TEXT =
  'شكراً لتواصلك 🙏 ده رد تلقائي، وهنرد عليك أقرب وقت. لو الموضوع مستعجل، تقدر تتصل بالمحل مباشرة.\n\n' +
  "Thanks for reaching out! This is an automated reply — we'll get back to you soon. For anything urgent, please call the shop directly.";

interface WhatsappWebhookMessage {
  id: string;
  from: string;
  type: string;
  text?: { body: string };
}

interface WhatsappWebhookPayload {
  entry?: {
    changes?: {
      value?: {
        messages?: WhatsappWebhookMessage[];
      };
    }[];
  }[];
}

@Controller('whatsapp')
export class WhatsappWebhookController {
  private readonly logger = new Logger(WhatsappWebhookController.name);

  constructor(
    private readonly config: ConfigService,
    private readonly whatsapp: WhatsappService,
    private readonly prisma: PrismaService,
  ) {}

  @Public()
  @Get('webhook')
  verifyWebhook(
    @Query('hub.mode') mode: string,
    @Query('hub.verify_token') verifyToken: string,
    @Query('hub.challenge') challenge: string,
  ): string {
    const expectedToken = this.config.get<string>('WHATSAPP_WEBHOOK_VERIFY_TOKEN');
    if (mode === 'subscribe' && expectedToken && verifyToken === expectedToken) {
      return challenge;
    }
    throw new ForbiddenException('WhatsApp webhook verification failed.');
  }

  @Public()
  @UseGuards(WhatsappSignatureGuard)
  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  async receiveMessage(@Body() payload: WhatsappWebhookPayload): Promise<{ received: true }> {
    const messages = this.extractMessages(payload);
    if (messages.length === 0) {
      return { received: true };
    }

    const newMessages = await this.prisma.whatsappMessage.createManyAndReturn({
      data: messages.map((message) => ({
        fromPhone: message.from,
        type: message.type,
        body: message.text?.body,
        messageId: message.id,
      })),
      skipDuplicates: true,
      select: { fromPhone: true },
    });

    const senders = [...new Set(newMessages.map((message) => message.fromPhone))];
    await Promise.all(senders.map((from) => this.replyIfDue(from)));

    return { received: true };
  }

  private extractMessages(payload: WhatsappWebhookPayload): WhatsappWebhookMessage[] {
    const messages: WhatsappWebhookMessage[] = [];
    for (const entry of payload.entry ?? []) {
      for (const change of entry.changes ?? []) {
        messages.push(...(change.value?.messages ?? []));
      }
    }
    return messages;
  }

  private async replyIfDue(from: string): Promise<void> {
    const phoneNumberId = this.config.get<string>('WHATSAPP_PHONE_NUMBER_ID');
    const accessToken = this.config.get<string>('WHATSAPP_ACCESS_TOKEN');
    if (!phoneNumberId || !accessToken) {
      return;
    }
    if (!(await this.claimAutoReply(from))) {
      return;
    }

    try {
      await this.whatsapp.sendTextMessage(phoneNumberId, accessToken, from, AUTO_REPLY_TEXT);
    } catch (error) {
      this.logger.error(
        `Could not send WhatsApp auto-reply: ${error instanceof Error ? error.message : 'unknown error'}`,
      );
    }
  }

  private async claimAutoReply(phone: string): Promise<boolean> {
    const now = new Date();
    const cooldownStartedAt = new Date(now.getTime() - AUTO_REPLY_COOLDOWN_MS);
    const { count } = await this.prisma.whatsappAutoReply.updateMany({
      where: { phone, repliedAt: { lte: cooldownStartedAt } },
      data: { repliedAt: now },
    });
    if (count === 1) {
      return true;
    }
    try {
      await this.prisma.whatsappAutoReply.create({ data: { phone, repliedAt: now } });
      return true;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        return false;
      }
      throw error;
    }
  }
}
