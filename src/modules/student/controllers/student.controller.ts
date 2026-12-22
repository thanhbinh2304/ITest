import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ResponseMessage, Roles } from 'common/decorators';
import { ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { SwaggerDoc } from 'common/swagger';
import { SortOrder, UserRole } from 'common/enums';
import { GenderType } from 'generated/prisma/enums';

import { StudentService } from '../services/student.service';
import { StudentSearchDto } from '../dtos';

@ApiBearerAuth()
@Controller('students')
export class StudentController {
  constructor(private readonly studentService: StudentService) {}

  @SwaggerDoc({
    summary: 'Get All Students',
    description:
      'Retrieve students with pagination, sorting, and optional search by student code or full name. Filter by gender.',
    status: 200
  })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({ name: 'search', required: false, type: String, example: 'Nguyen' })
  @ApiQuery({
    name: 'sortOrder',
    required: false,
    enum: SortOrder,
    description: 'Sort order (desc or asc). Also accepts legacy values: 0 = desc, 1 = asc.',
    example: SortOrder.DESC
  })
  @ApiQuery({
    name: 'gender',
    required: false,
    enum: GenderType,
    description: 'Filter students by gender.'
  })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Get()
  @ResponseMessage('Lấy danh sách sinh viên thành công')
  async getAll(@Query() query: StudentSearchDto) {
    return this.studentService.findAll(query);
  }

  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Post('filter-invalid')
  @ResponseMessage('Lọc thành công')
  async filterInvalidStudentCodes(@Body('studentCodes') studentCodes: string[]) {
    return this.studentService.getExistingStudentCodes(studentCodes);
  }
}
