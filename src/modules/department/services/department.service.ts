import { Injectable } from '@nestjs/common';

import { DepartmentRepository } from '../repositories/department.repository';
import { CreateDepartmentDto } from '../dtos';

@Injectable()
export class DepartmentService {
  constructor(private readonly departmentRepo: DepartmentRepository) {}

  async create(departmentDto: CreateDepartmentDto) {
    return await this.departmentRepo.create(departmentDto);
  }
}
