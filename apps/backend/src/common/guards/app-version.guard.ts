import { CanActivate, ExecutionContext, HttpException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { isOlderVersion } from '../app-version';
import { APP_VERSION_HEADER, UPGRADE_REQUIRED_ERROR_CODE, UPGRADE_REQUIRED_STATUS } from '../constants';

@Injectable()
export class AppVersionGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const minimum = this.config.get<string>('MIN_MOBILE_APP_VERSION');
    const version = context.switchToHttp().getRequest<{ headers: Record<string, string | undefined> }>().headers[
      APP_VERSION_HEADER
    ];
    if (minimum && version && isOlderVersion(version, minimum)) {
      throw new HttpException(
        {
          statusCode: UPGRADE_REQUIRED_STATUS,
          error: 'Upgrade Required',
          message: 'Please update the app to keep using it.',
          code: UPGRADE_REQUIRED_ERROR_CODE,
        },
        UPGRADE_REQUIRED_STATUS,
      );
    }
    return true;
  }
}
