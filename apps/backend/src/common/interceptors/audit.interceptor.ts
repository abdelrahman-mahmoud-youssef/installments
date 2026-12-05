import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Response } from 'express';
import { Observable, tap } from 'rxjs';
import { IDEMPOTENT_REPLAYED_HEADER } from '../constants';
import { AuditMetadata, AUDIT_KEY } from '../decorators/audit.decorator';
import { AuthenticatedUser } from '../decorators/current-user.decorator';
import { AuditLogService } from '../../modules/audit/audit-log.service';

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditInterceptor.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly auditLogService: AuditLogService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const metadata = this.reflector.get<AuditMetadata | undefined>(AUDIT_KEY, context.getHandler());
    if (!metadata) {
      return next.handle();
    }

    const request = context
      .switchToHttp()
      .getRequest<{ user: AuthenticatedUser; params: Record<string, string> }>();
    const httpResponse = context.switchToHttp().getResponse<Response>();

    return next.handle().pipe(
      tap((response) => {
        if (httpResponse.hasHeader(IDEMPOTENT_REPLAYED_HEADER)) {
          return;
        }
        const entityId = request.params.id ?? (response as { id?: string } | undefined)?.id ?? null;
        this.auditLogService
          .record(
            request.user.tenantId,
            {
              id: request.user.userId,
              name: request.user.name ?? request.user.email,
              email: request.user.email,
              role: request.user.role,
            },
            metadata.action,
            metadata.entityType,
            entityId,
          )
          .catch((error: unknown) => this.logger.error('Failed to record audit log entry', error));
      }),
    );
  }
}
