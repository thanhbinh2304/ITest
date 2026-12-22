/* eslint-disable @typescript-eslint/no-explicit-any */
import { AuditLogEvent } from 'events/audit-log.events';

import { BadRequestException, CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { catchError, Observable, tap, throwError } from 'rxjs';
import { AUDIT_LOG_DATA_DIFF_KEY } from 'common/decorators/audit-log.data.diff.decorator';
import { IAccountRequest, IAuditLogDecorator, IAuditLogPayload } from 'shared/interfaces';
import requestIp from 'request-ip';
import { AUDIT_LOG_EVENT, REQUEST } from 'common/constants';
import { env } from 'config';
import { StatusType } from 'generated/prisma/enums';
import { CustomLogger } from 'logger/logger.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
@Injectable()
export class AuditLogInterceptor implements NestInterceptor {
  constructor(
    private readonly logger: CustomLogger,
    private readonly reflector: Reflector,
    private readonly eventEmitter: EventEmitter2
  ) {}

  private isValidationPipeError(error: unknown): boolean {
    if (!(error instanceof BadRequestException)) {
      return false;
    }

    const response = error.getResponse();
    if (!response || typeof response !== 'object') {
      return false;
    }

    const responseObj = response as { message?: unknown; error?: unknown; statusCode?: unknown };
    return responseObj.statusCode === 400 && responseObj.error === 'Bad Request' && Array.isArray(responseObj.message);
  }

  private async sendAuditLog(
    auditMeta: IAuditLogDecorator,
    request: Request,
    account: IAccountRequest,
    status: StatusType,
    serviceName: string,
    after: any
  ) {
    const { route } = request;
    const { entityName, action, entityIdParam } = auditMeta;
    const endpoint = route?.path ?? request.originalUrl ?? '';
    const ip = requestIp.getClientIp(request);
    // Tạo retentionDate = hiện tại + 2 tháng
    const retentionDate = new Date();
    retentionDate.setMonth(retentionDate.getMonth() + parseInt(env.RETENTION_DATE, 10));
    const auditLog: IAuditLogPayload = {
      entityId: entityIdParam
        ? (request.params?.[entityIdParam] as string) // ← lấy đúng param
        : ((request.params?.id as string) ?? null),
      ipAddress: ip,
      entityName,
      action,
      userAgent: request.headers[REQUEST.REQUEST_HEADER_USER_AGENT] as string,
      accountId: account?.accountId,
      endpoint,
      retentionDate,
      status,
      serviceName,
      after
    };

    if (request[AUDIT_LOG_DATA_DIFF_KEY]) {
      auditLog.diff = request[AUDIT_LOG_DATA_DIFF_KEY];
    }
    try {
      this.eventEmitter.emit(AUDIT_LOG_EVENT, new AuditLogEvent(auditLog));
    } catch (error) {
      this.logger.error('AuditLog event emit failed', error);
    }
  }

  intercept(context: ExecutionContext, next: CallHandler<any>): Observable<any> {
    const auditMeta: IAuditLogDecorator = this.reflector.get('audit', context.getHandler());

    if (!auditMeta) return next.handle();

    const request = context.switchToHttp().getRequest();
    const module = context.getClass().prototype.constructor;
    const serviceName = module?.name ?? 'Unknown';
    const { entityName, action, entityIdParam } = auditMeta;
    return next.handle().pipe(
      tap((data) => {
        void this.sendAuditLog(
          { entityName, action, entityIdParam },
          request,
          request?.user,
          'SUCCESS',
          serviceName,
          data.data
        );
      }),
      catchError((error) => {
        if (this.isValidationPipeError(error)) {
          return throwError(() => error);
        }

        void this.sendAuditLog(
          { entityName, action, entityIdParam },
          request,
          request?.user,
          'FAILED',
          serviceName,
          null
        );
        return throwError(() => error);
      })
    );
  }
}
