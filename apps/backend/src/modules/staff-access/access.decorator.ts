import { SetMetadata } from '@nestjs/common';
import { AccessLevel } from '@prisma/client';
import { AccessAction, AccessModule } from './staff-access';

export const ACCESS_KEY = 'staffAccess';
export const CUSTOMER_ACCESS_KEY = 'customerAccess';
export const ANY_STAFF_KEY = 'anyStaff';

export interface AccessRequirement {
  module: AccessModule;
  level: AccessLevel;
  action?: AccessAction;
}

export interface CustomerAccessRequirement {
  level: AccessLevel;
  action?: AccessAction;
}

export const Access = (module: AccessModule, level: AccessLevel, action?: AccessAction): MethodDecorator & ClassDecorator =>
  SetMetadata<string, AccessRequirement>(ACCESS_KEY, { module, level, action });

export const CustomerAccess = (level: AccessLevel, action?: AccessAction): MethodDecorator & ClassDecorator =>
  SetMetadata<string, CustomerAccessRequirement>(CUSTOMER_ACCESS_KEY, { level, action });

export const AnyStaff = (): MethodDecorator & ClassDecorator => SetMetadata(ANY_STAFF_KEY, true);
