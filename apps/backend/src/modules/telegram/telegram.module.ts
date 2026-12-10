import { Module } from '@nestjs/common';
import { BotTokenBackfill } from './bot-token-backfill';
import { BotTokenCipher } from './bot-token-cipher';
import { TelegramService } from './telegram.service';

@Module({
  providers: [TelegramService, BotTokenCipher, BotTokenBackfill],
  exports: [TelegramService, BotTokenCipher],
})
export class TelegramModule {}
