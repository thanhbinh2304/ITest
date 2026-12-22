import { SwaggerDoc } from 'common/swagger';
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseArrayPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query
} from '@nestjs/common';
import { ResponseMessage, Roles } from 'common/decorators';
import { ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { SortOrder, UserRole } from 'common/enums';
import { ExamRegistrationStatusType } from 'generated/prisma/enums';

import { ExamRegistrationService } from '../services/exam-registration.service';
import { AccessStateDto, CreateExamRegistrationDto, ExamRegistrationSearchDto, StudentAccessStateDto } from '../dtos';

@ApiBearerAuth()
@Controller('exam-registrations')
export class ExamRegistrationController {
  constructor(private readonly examRegistrationService: ExamRegistrationService) {}

  @SwaggerDoc({
    summary: 'Get Exam Registrations',
    description:
      'Retrieve exam registrations with pagination, search by candidateNumber/fullName/studentCode, and filter by status. Sorted by fullName.',
    status: 200
  })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({ name: 'search', required: false, type: String, example: 'Nguyen' })
  @ApiQuery({
    name: 'sortOrder',
    required: false,
    enum: SortOrder,
    description: 'Sort order (desc or asc).',
    example: SortOrder.ASC
  })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ExamRegistrationStatusType,
    description: 'Filter by registration status.'
  })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Get(':examSessionId')
  @ResponseMessage('Lấy danh sách đăng ký thi thành công')
  async getAll(
    @Param(
      'examSessionId',
      new ParseUUIDPipe({ exceptionFactory: () => new BadRequestException('Mã ca thi không hợp lệ') })
    )
    examSessionId: string,
    @Query() query: ExamRegistrationSearchDto
  ) {
    return this.examRegistrationService.findAll(examSessionId, query);
  }

  @SwaggerDoc({
    summary: 'Create Exam List',
    bodyType: CreateExamRegistrationDto,
    isArray: true
  })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Post(':examSessionId')
  @ResponseMessage('Thêm danh sách thí sinh thi thành công')
  async create(
    @Param(
      'examSessionId',
      new ParseUUIDPipe({ exceptionFactory: () => new BadRequestException('Mã ca thi không hợp lệ') })
    )
    examSessionId: string,
    @Body(new ParseArrayPipe({ items: CreateExamRegistrationDto, whitelist: true, forbidNonWhitelisted: true }))
    dto: CreateExamRegistrationDto[]
  ) {
    return this.examRegistrationService.createMany(examSessionId, dto);
  }

  @SwaggerDoc({
    summary: 'Set Exam Access State',
    bodyType: AccessStateDto
  })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Patch(':examSessionId/state')
  @ResponseMessage('Cập nhật quyền vào thi thành công')
  async setExamAccessState(
    @Param(
      'examSessionId',
      new ParseUUIDPipe({ exceptionFactory: () => new BadRequestException('Mã ca thi không hợp lệ') })
    )
    examSessionId: string,
    @Body() dto: AccessStateDto
  ) {
    return this.examRegistrationService.setExamAccessState(examSessionId, dto.isAccessGranted);
  }

  @SwaggerDoc({
    summary: 'Set Student Exam Access State',
    bodyType: StudentAccessStateDto
  })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Patch(':examSessionId/student/state')
  @ResponseMessage('Cập nhật quyền vào thi thành công')
  async setStudentExamAccessState(
    @Param(
      'examSessionId',
      new ParseUUIDPipe({ exceptionFactory: () => new BadRequestException('Mã ca thi không hợp lệ') })
    )
    examSessionId: string,
    @Body() dto: StudentAccessStateDto
  ) {
    return this.examRegistrationService.setStudentExamAccessState(examSessionId, dto.studentCode, dto.isAccessGranted);
  }

  @SwaggerDoc({
    summary: 'Soft Delete Student from Exam Session'
  })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Delete(':examSessionId/students/:studentId')
  @ResponseMessage('Xóa sinh viên khỏi ca thi thành công')
  async softDeleteStudent(
    @Param(
      'examSessionId',
      new ParseUUIDPipe({ exceptionFactory: () => new BadRequestException('Mã ca thi không hợp lệ') })
    )
    examSessionId: string,
    @Param('studentId') studentId: string
  ) {
    return this.examRegistrationService.softDeleteStudent(examSessionId, studentId);
  }
}
