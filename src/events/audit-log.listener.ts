import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { AUDIT_LOG_EVENT } from 'common/constants';

import { AuditLogService } from '../modules/audit-log/services/audit-log.service';

import { AuditLogEvent } from './audit-log.events';

@Injectable()
export class AuditLogListener {
  constructor(private readonly auditLogService: AuditLogService) {}

  @OnEvent(AUDIT_LOG_EVENT, { async: true })
  async handleAuditLogEvent(event: AuditLogEvent) {
    await this.auditLogService.sendAuditLog(event.payload);
  }
}
