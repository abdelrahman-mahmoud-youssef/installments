import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { BotTokenCipher, isPlaintextBotToken } from './bot-token-cipher';

@Injectable()
export class BotTokenBackfill implements OnApplicationBootstrap {
  private readonly logger = new Logger(BotTokenBackfill.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cipher: BotTokenCipher,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const tenants = await this.prisma.tenant.findMany({
      where: { telegramBotToken: { contains: ':' } },
      select: { id: true, telegramBotToken: true },
    });
    for (const tenant of tenants) {
      if (!tenant.telegramBotToken || !isPlaintextBotToken(tenant.telegramBotToken)) {
        continue;
      }
      await this.prisma.tenant.updateMany({
        where: { id: tenant.id, telegramBotToken: tenant.telegramBotToken },
        data: { telegramBotToken: this.cipher.seal(tenant.telegramBotToken) },
      });
    }
    if (tenants.length > 0) {
      this.logger.log(`Encrypted ${tenants.length} stored Telegram bot tokens.`);
    }
  }
}
