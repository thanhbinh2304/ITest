import { UserRole } from 'common/enums';
import { Body, Controller, Post, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { ResponseMessage, Roles } from 'common/decorators';
import { SwaggerDoc } from 'common/swagger';
import { TrimInterceptor } from 'common/interceptors';

import { DepartmentService } from '../services/department.service';
import { CreateDepartmentDto } from '../dtos';

@ApiBearerAuth()
@Controller('departments')
export class DepartmentController {
  constructor(private readonly departmentService: DepartmentService) {}

  @SwaggerDoc({
    summary: 'Create Department',
    bodyType: CreateDepartmentDto,
    status: 201
  })
  @Roles(UserRole.ADMIN)
  @Post('')
  @UseInterceptors(new TrimInterceptor())
  @ResponseMessage('Tạo phòng ban thành công')
  async create(@Body() dto: CreateDepartmentDto) {
    return this.departmentService.create(dto);
  }
}
