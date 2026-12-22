import { Injectable } from '@nestjs/common';
import { AuditLog } from 'generated/prisma/client';
import { PrismaService } from 'modules/prisma/prisma.service';
import { IAuditLogPayload } from 'shared/interfaces';

@Injectable()
export class AuditLogRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: IAuditLogPayload): Promise<AuditLog> {
    return this.prisma.auditLog.create({
      data
    });
  }
}
