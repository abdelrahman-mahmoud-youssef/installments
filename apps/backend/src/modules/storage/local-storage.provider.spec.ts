import { ConfigService } from '@nestjs/config';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { LocalStorageProvider } from './local-storage.provider';

describe('LocalStorageProvider', () => {
  let rootDir: string;
  let provider: LocalStorageProvider;

  beforeEach(async () => {
    rootDir = await fs.mkdtemp(join(tmpdir(), 'local-storage-'));
    const uploadsDir = join(rootDir, 'uploads');
    await fs.mkdir(uploadsDir);
    await fs.writeFile(join(rootDir, '.env'), 'SECRET=value');
    provider = new LocalStorageProvider({ getOrThrow: () => uploadsDir } as unknown as ConfigService);
  });

  afterEach(async () => {
    await fs.rm(rootDir, { recursive: true, force: true });
  });

  it('reads a file it saved', async () => {
    await provider.save('payment-claims/tenant-1/abc.png', Buffer.from('image'));

    const { buffer, contentType } = await provider.getAssetBytes('payment-claims/tenant-1/abc.png');

    expect(buffer.toString()).toBe('image');
    expect(contentType).toBe('image/png');
  });

  it('refuses to read a key that climbs out of the uploads folder', async () => {
    await expect(provider.getAssetBytes('payment-claims/../../.env')).rejects.toThrow('outside the uploads folder');
  });

  it('refuses to write a key that climbs out of the uploads folder', async () => {
    await expect(provider.save('../escaped.png', Buffer.from('image'))).rejects.toThrow('outside the uploads folder');
  });
});
