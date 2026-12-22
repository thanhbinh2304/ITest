import { UserRole } from 'common/enums';
import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { SwaggerDoc } from 'common/swagger';
import { ResponseMessage, Roles } from 'common/decorators';
import { ApiBearerAuth } from '@nestjs/swagger';

import { ExamSessionTeacherService } from '../services/exam-session-teacher.service';
import { CreateExamSessionTeacherDto } from '../dtos';

@ApiBearerAuth()
@Controller('exam-session-teachers')
export class ExamSessionTeacherController {
  constructor(private readonly examSessionTeacherService: ExamSessionTeacherService) {}

  @SwaggerDoc({
    summary: 'Assign teacher to exam session',
    bodyType: CreateExamSessionTeacherDto
  })
  @Roles(UserRole.ADMIN)
  @Post('')
  @ResponseMessage('Phân công giám thị thành công')
  async create(@Body() dto: CreateExamSessionTeacherDto) {
    return await this.examSessionTeacherService.create(dto);
  }

  @SwaggerDoc({
    summary: 'Get exam session teachers by exam session id',
    status: 200
  })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Get('/:examSessionId')
  @ResponseMessage('Get exam session teachers successfully')
  async findByExamSessionId(@Param('examSessionId') examSessionId: string) {
    return await this.examSessionTeacherService.findByExamSessionId(examSessionId);
  }

  @SwaggerDoc({
    summary: 'Delete exam session teacher by id',
    status: 200
  })
  @Roles(UserRole.ADMIN)
  @Delete(':examSessionTeacherId')
  @ResponseMessage('Delete exam session teacher successfully')
  async deleteById(@Param('examSessionTeacherId') examSessionTeacherId: string) {
    return await this.examSessionTeacherService.deleteById(examSessionTeacherId);
  }
}
