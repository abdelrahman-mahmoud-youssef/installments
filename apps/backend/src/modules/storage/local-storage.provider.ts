import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { promises as fs } from 'fs';
import { basename, dirname, join, resolve, sep } from 'path';
import { getUploadsDir } from '../../config/uploads-dir';
import { StorageProvider } from './storage-provider.interface';

function contentTypeFor(key: string): string {
  return key.endsWith('.png') ? 'image/png' : 'image/jpeg';
}

@Injectable()
export class LocalStorageProvider implements StorageProvider {
  private readonly uploadsDir: string;

  constructor(config: ConfigService) {
    this.uploadsDir = resolve(getUploadsDir(config));
  }

  async save(key: string, buffer: Buffer): Promise<string> {
    const filePath = this.pathInsideUploads(key);
    await fs.mkdir(dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, buffer);
    return `/uploads/${key}`;
  }

  async deleteByPrefix(prefix: string): Promise<void> {
    const dir = this.pathInsideUploads(dirname(prefix));
    const filePrefix = basename(prefix);
    let entries: string[];
    try {
      entries = await fs.readdir(dir);
    } catch {
      return;
    }
    const matches = entries.filter((entry) => entry.startsWith(filePrefix));
    await Promise.all(matches.map((entry) => fs.rm(join(dir, entry), { force: true })));
  }

  async getAssetUrl(key: string): Promise<string> {
    return `/uploads/${key}`;
  }

  async getAssetBytes(key: string): Promise<{ buffer: Buffer; contentType: string }> {
    const buffer = await fs.readFile(this.pathInsideUploads(key));
    return { buffer, contentType: contentTypeFor(key) };
  }

  private pathInsideUploads(key: string): string {
    const filePath = resolve(this.uploadsDir, key);
    if (!filePath.startsWith(this.uploadsDir + sep)) {
      throw new Error(`Refusing a storage key outside the uploads folder: ${key}`);
    }
    return filePath;
  }
}
