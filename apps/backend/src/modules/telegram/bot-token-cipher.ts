import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { decrypt, encrypt } from '../../common/crypto';

const KEY_PURPOSE = 'telegram-bot-token';
const PLAINTEXT_BOT_TOKEN_MARKER = ':';

export function isPlaintextBotToken(storedToken: string): boolean {
  return storedToken.includes(PLAINTEXT_BOT_TOKEN_MARKER);
}

@Injectable()
export class BotTokenCipher {
  private readonly key: string;

  constructor(config: ConfigService) {
    this.key = `${config.getOrThrow<string>('TWO_FACTOR_ENCRYPTION_KEY')}:${KEY_PURPOSE}`;
  }

  seal(botToken: string): string {
    return encrypt(botToken, this.key);
  }

  open(storedToken: string): string {
    return isPlaintextBotToken(storedToken) ? storedToken : decrypt(storedToken, this.key);
  }
}
