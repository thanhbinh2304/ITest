import { Injectable } from '@nestjs/common';
import { PrismaService } from 'modules/prisma/prisma.service';
import { Department } from 'generated/prisma/client';

import { CreateDepartmentDto } from '../dtos';

@Injectable()
export class DepartmentRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: CreateDepartmentDto): Promise<Department> {
    return await this.prisma.department.create({ data });
  }
}
