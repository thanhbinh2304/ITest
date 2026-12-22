import { AuditLogListener } from 'events/audit-log.listener';

import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';

import { AuditLogService } from './services/audit-log.service';
import { AuditLogController } from './audit-log.controller';
import { AuditLogRepository } from './repositories/audit-log.repository';
import { AuditLogInterceptor } from './interceptors/audit-log.interceptor';

@Module({
  controllers: [AuditLogController],
  providers: [
    AuditLogService,
    AuditLogRepository,
    AuditLogListener,
    {
      provide: APP_INTERCEPTOR,
      useClass: AuditLogInterceptor
    }
  ]
})
export class AuditLogModule {}
