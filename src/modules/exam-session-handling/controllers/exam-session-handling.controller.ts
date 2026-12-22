import { BadRequestException, Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { SortOrder, UserRole } from 'common/enums';
import { ProctoringHandleType } from 'generated/prisma/enums';
import { SwaggerDoc } from 'common/swagger';
import { IAccountRequest } from 'shared/interfaces';
import { ResponseMessage, User, Roles } from 'common/decorators';

import { CreateExamSessionHandlingDto, ExamSessionHandlingSearchDto } from '../dtos';
import { ExamSessionHandlingService } from '../services/exam-session-handling.service';

@ApiBearerAuth()
@Controller('exam-session-handlings')
export class ExamSessionHandlingController {
  constructor(private readonly examSessionHandlingService: ExamSessionHandlingService) {}

  @SwaggerDoc({
    summary: 'Create exam session handling',
    bodyType: CreateExamSessionHandlingDto,
    status: 201
  })
  @Roles(UserRole.TEACHER)
  @Post(':examAttemptId')
  @ResponseMessage('Tạo xử lý ca thi thành công')
  async create(
    @Body() dto: CreateExamSessionHandlingDto,
    @Param(
      'examAttemptId',
      new ParseUUIDPipe({ exceptionFactory: () => new BadRequestException('Mã lượt làm bài không hợp lệ') })
    )
    examAttemptId: string,
    @User() account: IAccountRequest
  ) {
    return this.examSessionHandlingService.create(examAttemptId, dto, account.accountId);
  }

  @SwaggerDoc({
    summary: 'Get all exam session handlings',
    status: 200
  })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({ name: 'studentCode', required: false, type: String })
  @ApiQuery({ name: 'examSessionId', required: false, type: String })
  @ApiQuery({ name: 'type', required: false, enum: ProctoringHandleType })
  @ApiQuery({
    name: 'sortOrder',
    required: false,
    enum: SortOrder,
    description: 'Sort order by createdAt (desc or asc). Also accepts legacy values: 0 = desc, 1 = asc.',
    example: SortOrder.DESC
  })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Get('')
  @ResponseMessage('Lấy danh sách xử lý ca thi thành công')
  async findAll(@Query() query: ExamSessionHandlingSearchDto) {
    return this.examSessionHandlingService.findAll(query);
  }
}
