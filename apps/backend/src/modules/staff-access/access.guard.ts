import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AccessLevel, CustomerKind, Role } from '@prisma/client';
import { ACCESS_DENIED_ERROR_CODE } from '../../common/constants';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ACCESS_KEY,
  AccessRequirement,
  ANY_STAFF_KEY,
  CUSTOMER_ACCESS_KEY,
  CustomerAccessRequirement,
} from './access.decorator';
import { canReachCustomerKind, viewableCustomerKinds } from './customer-kind-access';
import { hasAccess, StaffAccessProfile } from './staff-access';

interface AccessRequest {
  user?: AuthenticatedUser;
  params: Record<string, string | undefined>;
  query: Record<string, unknown>;
  body: unknown;
}

export function accessDenied(): ForbiddenException {
  return new ForbiddenException({
    statusCode: 403,
    error: 'Forbidden',
    message: 'You do not have access to this.',
    code: ACCESS_DENIED_ERROR_CODE,
  });
}

function meetsRequirement(profile: StaffAccessProfile, requirement: AccessRequirement): boolean {
  return (
    hasAccess(profile, requirement.module, requirement.level) &&
    (!requirement.action || profile.actions[requirement.action])
  );
}

function requestedKind(request: AccessRequest): CustomerKind | undefined {
  const fromQuery = request.query.kind;
  const fromBody = typeof request.body === 'object' && request.body !== null ? (request.body as { kind?: unknown }).kind : undefined;
  const kind = fromQuery ?? fromBody;
  return Object.values(CustomerKind).find((value) => value === kind);
}

@Injectable()
export class AccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AccessRequest>();
    const user = request.user;
    if (!user || user.role !== Role.STAFF) {
      return true;
    }
    const targets = [context.getHandler(), context.getClass()];
    const requirement = this.reflector.getAllAndOverride<AccessRequirement | undefined>(ACCESS_KEY, targets);
    if (requirement) {
      return this.allowIf(meetsRequirement(user.access, requirement));
    }
    const customerRequirement = this.reflector.getAllAndOverride<CustomerAccessRequirement | undefined>(
      CUSTOMER_ACCESS_KEY,
      targets,
    );
    if (customerRequirement) {
      return this.allowIf(await this.meetsCustomerRequirement(user, request, customerRequirement));
    }
    return this.allowIf(this.reflector.getAllAndOverride<boolean | undefined>(ANY_STAFF_KEY, targets) === true);
  }

  private allowIf(allowed: boolean): true {
    if (!allowed) {
      throw accessDenied();
    }
    return true;
  }

  private async meetsCustomerRequirement(
    user: AuthenticatedUser,
    request: AccessRequest,
    requirement: CustomerAccessRequirement,
  ): Promise<boolean> {
    if (requirement.action && !user.access.actions[requirement.action]) {
      return false;
    }
    const kind = request.params.id ? await this.findCustomerKind(user.tenantId, request.params.id) : requestedKind(request);
    if (kind) {
      return canReachCustomerKind(user.access, kind, requirement.level);
    }
    if (request.params.id) {
      return true;
    }
    if (requirement.level === AccessLevel.ACT) {
      return canReachCustomerKind(user.access, CustomerKind.CONTRACT, AccessLevel.ACT);
    }
    return viewableCustomerKinds(user.access).length > 0;
  }

  private async findCustomerKind(tenantId: string, id: string): Promise<CustomerKind | undefined> {
    const customer = await this.prisma.customer.findFirst({ where: { id, tenantId }, select: { kind: true } });
    return customer?.kind;
  }
}
