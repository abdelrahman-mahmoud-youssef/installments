import { Injectable, UnauthorizedException } from '@nestjs/common';
import { AccessLevel, Role, WalletAccess } from '@prisma/client';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { DEACTIVATED_ACCOUNT_MESSAGE, SESSION_ENDED_MESSAGE } from '../../common/constants';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ADMIN_ACCESS,
  NO_ACCESS,
  StaffAccessProfile,
  toAccessProfile,
  withShopFeatures,
} from '../staff-access/staff-access';
import { JwtPayload } from './jwt-payload.interface';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: JwtPayload): Promise<AuthenticatedUser> {
    if ('purpose' in payload || 'scope' in payload) {
      throw new UnauthorizedException('Invalid token.');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        isActive: true,
        sessionVersion: true,
        walletAccess: true,
        staffAccess: true,
        tenant: { select: { subscriptionExpiresOn: true, jameyaEnabled: true } },
      },
    });
    if (!user || !user.isActive) {
      throw new UnauthorizedException(DEACTIVATED_ACCOUNT_MESSAGE);
    }
    if ((payload.sessionVersion ?? 0) !== user.sessionVersion) {
      throw new UnauthorizedException(SESSION_ENDED_MESSAGE);
    }
    const access = withShopFeatures(
      payload.role === Role.ADMIN ? ADMIN_ACCESS : user.staffAccess ? toAccessProfile(user.staffAccess) : NO_ACCESS,
      user.tenant.jameyaEnabled,
    );
    return {
      userId: payload.sub,
      tenantId: payload.tenantId,
      role: payload.role,
      email: payload.email,
      name: payload.name ?? payload.email,
      walletAccess: effectiveWalletAccess(user.walletAccess, access),
      subscriptionExpiresOn: user.tenant.subscriptionExpiresOn,
      jameyaEnabled: user.tenant.jameyaEnabled,
      access,
    };
  }
}

function effectiveWalletAccess(walletAccess: WalletAccess, access: StaffAccessProfile): WalletAccess {
  return access.modules.wallets === AccessLevel.HIDDEN ? WalletAccess.NONE : walletAccess;
}
