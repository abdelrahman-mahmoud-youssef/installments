import { AccessLevel } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsObject, ValidateNested } from 'class-validator';

export class StaffAccessModulesDto {
  @IsEnum(AccessLevel)
  customers!: AccessLevel;

  @IsEnum(AccessLevel)
  contracts!: AccessLevel;

  @IsEnum(AccessLevel)
  paymentClaims!: AccessLevel;

  @IsEnum(AccessLevel)
  jameyas!: AccessLevel;

  @IsEnum(AccessLevel)
  wallets!: AccessLevel;

  @IsEnum(AccessLevel)
  reports!: AccessLevel;

  @IsEnum(AccessLevel)
  dashboard!: AccessLevel;

  @IsEnum(AccessLevel)
  adsAndOffers!: AccessLevel;

  @IsEnum(AccessLevel)
  activityLog!: AccessLevel;
}

export class StaffAccessActionsDto {
  @IsBoolean()
  handOverJameyaPayout!: boolean;

  @IsBoolean()
  cancelContract!: boolean;

  @IsBoolean()
  adjustWalletBalance!: boolean;

  @IsBoolean()
  deleteCustomer!: boolean;
}

export class UpdateStaffAccessDto {
  @IsObject()
  @ValidateNested()
  @Type(() => StaffAccessModulesDto)
  modules!: StaffAccessModulesDto;

  @IsObject()
  @ValidateNested()
  @Type(() => StaffAccessActionsDto)
  actions!: StaffAccessActionsDto;
}
