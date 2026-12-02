import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AccessLevel, Prisma, Role, WalletAccess } from '@prisma/client';
import { hashPassword } from '../../common/password';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateStaffDto } from './dto/create-staff.dto';
import { UpdateStaffDto } from './dto/update-staff.dto';
import { UpdateStaffWalletAccessDto } from './dto/update-staff-wallet-access.dto';
import { UpdateStaffAccessDto } from './dto/update-staff-access.dto';
import {
  findAccessRuleViolations,
  matchPreset,
  NO_ACCESS,
  PRESET_ACCESS,
  StaffAccessProfile,
  toAccessColumns,
  toAccessProfile,
} from '../staff-access/staff-access';

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  walletAccess: WalletAccess;
  paymentMethodIds: string[];
  createdAt: Date;
  access: StaffAccessProfile;
  preset: string | null;
  lastAppVersion: string | null;
}

const EMAIL_TAKEN_ERROR = 'This email is already in use.';
const UNKNOWN_WALLET_ERROR = 'One or more selected wallets no longer exist.';
const ACCESS_RULES_ERROR = 'These access choices do not fit together.';

const ACCESS_WITHOUT_PRESET: StaffAccessProfile = {
  modules: { ...PRESET_ACCESS.full.modules, wallets: AccessLevel.HIDDEN },
  actions: PRESET_ACCESS.full.actions,
};

const STAFF_SELECT = {
  id: true,
  name: true,
  email: true,
  isActive: true,
  walletAccess: true,
  createdAt: true,
  lastAppVersion: true,
  staffAccess: true,
  walletGrants: { select: { paymentMethodId: true }, orderBy: { createdAt: 'asc' } },
} as const satisfies Prisma.UserSelect;

type StaffRecord = Prisma.UserGetPayload<{ select: typeof STAFF_SELECT }>;

function toStaffMember(user: StaffRecord): StaffMember {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    isActive: user.isActive,
    walletAccess: user.walletAccess,
    paymentMethodIds: user.walletGrants.map((grant) => grant.paymentMethodId),
    createdAt: user.createdAt,
    access: user.staffAccess ? toAccessProfile(user.staffAccess) : NO_ACCESS,
    preset: user.staffAccess?.preset ?? null,
    lastAppVersion: user.lastAppVersion,
  };
}

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async listStaff(tenantId: string): Promise<StaffMember[]> {
    const staff = await this.prisma.user.findMany({
      where: { tenantId, role: Role.STAFF },
      orderBy: { createdAt: 'desc' },
      select: STAFF_SELECT,
    });
    return staff.map(toStaffMember);
  }

  async createStaff(tenantId: string, dto: CreateStaffDto): Promise<StaffMember> {
    const passwordHash = await hashPassword(dto.password);
    const access = dto.preset ? PRESET_ACCESS[dto.preset] : ACCESS_WITHOUT_PRESET;
    try {
      const user = await this.prisma.user.create({
        data: {
          tenantId,
          name: dto.name,
          email: dto.email,
          passwordHash,
          role: Role.STAFF,
          walletAccess: access.modules.wallets === AccessLevel.HIDDEN ? WalletAccess.NONE : WalletAccess.ALL,
          staffAccess: { create: { tenantId, ...toAccessColumns(access), preset: dto.preset ?? null } },
        },
        select: STAFF_SELECT,
      });
      return toStaffMember(user);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new BadRequestException(EMAIL_TAKEN_ERROR);
      }
      throw error;
    }
  }

  async updateStaff(
    tenantId: string,
    requestingUserId: string,
    id: string,
    dto: UpdateStaffDto,
  ): Promise<StaffMember> {
    const target = await this.findManagedStaff(tenantId, requestingUserId, id);
    const user = await this.prisma.user.update({
      where: { id },
      data: { isActive: dto.isActive, deactivatedAt: dto.isActive ? null : (target.deactivatedAt ?? new Date()) },
      select: STAFF_SELECT,
    });
    return toStaffMember(user);
  }

  async updateStaffWalletAccess(
    tenantId: string,
    requestingUserId: string,
    id: string,
    dto: UpdateStaffWalletAccessDto,
  ): Promise<StaffMember> {
    await this.findManagedStaff(tenantId, requestingUserId, id);
    const synced = syncedWalletLevel(await this.findAccess(tenantId, id), dto.walletAccess);
    const paymentMethodIds = dto.walletAccess === WalletAccess.SELECTED ? dto.paymentMethodIds : [];
    const ownedWalletCount = await this.prisma.paymentMethod.count({
      where: { tenantId, id: { in: paymentMethodIds } },
    });
    if (ownedWalletCount !== paymentMethodIds.length) {
      throw new BadRequestException(UNKNOWN_WALLET_ERROR);
    }

    const [, , user] = await this.prisma.$transaction([
      this.prisma.staffWalletGrant.deleteMany({ where: { tenantId, userId: id } }),
      this.prisma.staffWalletGrant.createMany({
        data: paymentMethodIds.map((paymentMethodId) => ({ tenantId, userId: id, paymentMethodId })),
      }),
      this.prisma.user.update({
        where: { id },
        data: {
          walletAccess: dto.walletAccess,
          staffAccess: { upsert: { create: { tenantId, ...synced }, update: synced } },
        },
        select: STAFF_SELECT,
      }),
    ]);
    return toStaffMember(user);
  }

  async updateStaffAccess(
    tenantId: string,
    requestingUserId: string,
    id: string,
    dto: UpdateStaffAccessDto,
  ): Promise<StaffMember> {
    const target = await this.findManagedStaff(tenantId, requestingUserId, id);
    const access: StaffAccessProfile = { modules: { ...dto.modules }, actions: { ...dto.actions } };
    const violations = findAccessRuleViolations(access);
    if (violations.length > 0) {
      throw new BadRequestException({ statusCode: 400, error: 'Bad Request', message: ACCESS_RULES_ERROR, violations });
    }
    const columns = { ...toAccessColumns(access), preset: matchPreset(access) };
    const opensWallets = access.modules.wallets !== AccessLevel.HIDDEN && target.walletAccess === WalletAccess.NONE;
    const user = await this.prisma.user.update({
      where: { id },
      data: {
        ...(opensWallets && { walletAccess: WalletAccess.ALL }),
        staffAccess: { upsert: { create: { tenantId, ...columns }, update: columns } },
      },
      select: STAFF_SELECT,
    });
    return toStaffMember(user);
  }

  private async findAccess(tenantId: string, userId: string): Promise<StaffAccessProfile> {
    const row = await this.prisma.staffAccess.findFirst({ where: { tenantId, userId } });
    return row ? toAccessProfile(row) : ACCESS_WITHOUT_PRESET;
  }

  private async findManagedStaff(tenantId: string, requestingUserId: string, id: string) {
    if (id === requestingUserId) {
      throw new BadRequestException('You cannot change your own account here.');
    }

    const target = await this.prisma.user.findFirst({ where: { id, tenantId } });
    if (!target) {
      throw new NotFoundException('Staff account not found.');
    }
    if (target.role !== Role.STAFF) {
      throw new BadRequestException('Admin accounts cannot be managed here.');
    }
    return target;
  }
}

function syncedWalletLevel(current: StaffAccessProfile, walletAccess: WalletAccess) {
  const wallets =
    walletAccess === WalletAccess.NONE
      ? AccessLevel.HIDDEN
      : current.modules.wallets === AccessLevel.HIDDEN
        ? AccessLevel.ACT
        : current.modules.wallets;
  const access: StaffAccessProfile = {
    modules: { ...current.modules, wallets },
    actions: { ...current.actions, adjustWalletBalance: wallets === AccessLevel.ACT && current.actions.adjustWalletBalance },
  };
  return { ...toAccessColumns(access), preset: matchPreset(access) };
}
