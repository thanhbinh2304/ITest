import { Injectable } from '@nestjs/common';
import { IAuditLogPayload } from 'shared/interfaces';

import { AuditLogRepository } from '../repositories/audit-log.repository';

@Injectable()
export class AuditLogService {
  constructor(private readonly auditLogRepo: AuditLogRepository) {}

  async sendAuditLog(log: IAuditLogPayload) {
    return this.auditLogRepo.create(log);
  }
}
