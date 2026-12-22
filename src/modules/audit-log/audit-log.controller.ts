import { Controller } from '@nestjs/common';

import { AuditLogService } from './services/audit-log.service';

@Controller('audit-log')
export class AuditLogController {
  constructor(private readonly auditLogService: AuditLogService) {}
}
