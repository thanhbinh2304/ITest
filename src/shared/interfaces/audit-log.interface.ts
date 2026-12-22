import { Prisma } from 'generated/prisma/client';

import type { StatusType } from '../../generated/prisma/enums';

export interface IAuditLogPayload {
  // Who
  ipAddress: string;
  userAgent: string;
  accountId?: string;

  // What
  action: string;
  entityName: string;
  entityId?: string;

  // Where
  endpoint?: string;
  serviceName?: string;

  // How (change details)
  before?: Prisma.InputJsonValue;
  after?: Prisma.InputJsonValue;
  diff?: Prisma.InputJsonValue;

  // Context
  status?: StatusType;
  metadata?: Prisma.InputJsonValue;

  // Retention
  retentionDate: Date;
}

export interface IAuditLogDecorator {
  entityName: string;
  action: string;
  entityIdParam?: string;
}
