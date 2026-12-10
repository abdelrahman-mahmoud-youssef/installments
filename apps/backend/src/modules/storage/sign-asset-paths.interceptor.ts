import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, map } from 'rxjs';
import { AssetSigner } from './asset-signer';
import { signPrivateAssetPaths } from './sign-asset-paths';

@Injectable()
export class SignAssetPathsInterceptor implements NestInterceptor {
  constructor(private readonly signer: AssetSigner) {}

  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next
      .handle()
      .pipe(map((body: unknown) => signPrivateAssetPaths(body, (key) => this.signer.signedPath(key))));
  }
}
