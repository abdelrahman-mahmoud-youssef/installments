import { ConfigService } from '@nestjs/config';
import { BotTokenCipher, isPlaintextBotToken } from './bot-token-cipher';

const BOT_TOKEN = '123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw';

function cipherWithKey(key: string): BotTokenCipher {
  return new BotTokenCipher({ getOrThrow: () => key } as unknown as ConfigService);
}

describe('BotTokenCipher', () => {
  const cipher = cipherWithKey('an-encryption-key-that-is-long-enough');

  it('stores a token that no longer looks like a bot token and reads it back', () => {
    const sealed = cipher.seal(BOT_TOKEN);

    expect(sealed).not.toContain(BOT_TOKEN);
    expect(isPlaintextBotToken(sealed)).toBe(false);
    expect(cipher.open(sealed)).toBe(BOT_TOKEN);
  });

  it('still reads a token saved before encryption', () => {
    expect(cipher.open(BOT_TOKEN)).toBe(BOT_TOKEN);
  });

  it('cannot read a token sealed with another key', () => {
    const sealed = cipherWithKey('a-different-key-that-is-long-enough').seal(BOT_TOKEN);

    expect(() => cipher.open(sealed)).toThrow();
  });
});
