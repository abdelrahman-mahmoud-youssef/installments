import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AssetSigner } from './asset-signer';
import { AssetsController } from './assets.controller';
import { BackblazeStorageProvider } from './backblaze-storage.provider';
import { LocalStorageProvider } from './local-storage.provider';
import { STORAGE_PROVIDER, StorageProvider } from './storage-provider.interface';
import { SignAssetPathsInterceptor } from './sign-asset-paths.interceptor';
import { StorageService } from './storage.service';

@Module({
  controllers: [AssetsController],
  providers: [
    StorageService,
    AssetSigner,
    { provide: APP_INTERCEPTOR, useClass: SignAssetPathsInterceptor },
    {
      provide: STORAGE_PROVIDER,
      useFactory: (config: ConfigService): StorageProvider =>
        config.getOrThrow<string>('STORAGE_PROVIDER') === 'local'
          ? new LocalStorageProvider(config)
          : new BackblazeStorageProvider(config),
      inject: [ConfigService],
    },
  ],
  exports: [StorageService],
})
export class StorageModule {}
