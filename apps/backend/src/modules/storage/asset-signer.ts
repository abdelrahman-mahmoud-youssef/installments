import { createHmac } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { hasValidAssetSignature, isPublicAssetKey, signAssetKey } from './asset-signature';

const ASSET_SIGNING_PURPOSE = 'qistak-asset-links';
const MILLISECONDS_PER_SECOND = 1000;

export interface AssetLinkQuery {
  exp?: unknown;
  sig?: unknown;
}

function nowInSeconds(): number {
  return Math.floor(Date.now() / MILLISECONDS_PER_SECOND);
}

@Injectable()
export class AssetSigner {
  private readonly secret: string;

  constructor(config: ConfigService) {
    this.secret = createHmac('sha256', config.getOrThrow<string>('JWT_SECRET'))
      .update(ASSET_SIGNING_PURPOSE)
      .digest('hex');
  }

  signedPath(key: string): string {
    const { expiresAt, signature } = signAssetKey(key, this.secret, nowInSeconds());
    return `/assets/${key}?exp=${expiresAt}&sig=${signature}`;
  }

  canServe(key: string, query: AssetLinkQuery): boolean {
    return (
      isPublicAssetKey(key) ||
      hasValidAssetSignature(key, { expiresAt: query.exp, signature: query.sig }, this.secret, nowInSeconds())
    );
  }
}
