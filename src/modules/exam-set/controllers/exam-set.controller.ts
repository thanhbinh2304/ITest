import { Body, Controller, Delete, Get, Param, Post, Put, Query, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { SortOrder, UserRole } from 'common/enums';
import { ExamSetSortBy } from 'common/enums/sort-by.enum';
import { ResponseMessage, User, Roles } from 'common/decorators';
import { IAccountRequest } from 'shared/interfaces';
import { SwaggerDoc } from 'common/swagger';
import { TrimInterceptor } from 'common/interceptors';

import { ExamSetService } from '../services/exam-set.service';
import { CreateExamSetDto, UpdateExamSetDto } from '../dtos';
import { ExamSetSearchDto } from '../dtos/exam-set-search.dto';

@ApiBearerAuth()
@Controller('exam-sets')
export class ExamSetController {
  constructor(private readonly examSetService: ExamSetService) {}

  @SwaggerDoc({
    summary: 'Get All Exam Sets',
    description: 'Retrieve exam sets with pagination, sorting, and optional title search.',
    status: 200
  })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({ name: 'search', required: false, type: String, example: 'midterm' })
  @ApiQuery({
    name: 'sortOrder',
    required: false,
    enum: SortOrder,
    description: 'Sort order (desc or asc). Also accepts legacy values: 0 = desc, 1 = asc.',
    example: SortOrder.DESC
  })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    enum: ExamSetSortBy,
    description: 'Sort field for exam sets.'
  })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Get()
  @ResponseMessage('Lấy danh sách bộ đề thành công')
  async findAll(@Query() query: ExamSetSearchDto) {
    return this.examSetService.findAll(query);
  }
  @SwaggerDoc({
    summary: 'Create ExamSet',
    bodyType: CreateExamSetDto,
    status: 201
  })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Post('')
  @UseInterceptors(new TrimInterceptor())
  @ResponseMessage('Tạo bộ đề thành công')
  async create(@User() account: IAccountRequest, @Body() dto: CreateExamSetDto) {
    return this.examSetService.create(dto, account);
  }

  @SwaggerDoc({
    summary: 'Update ExamSet',
    bodyType: UpdateExamSetDto,
    status: 200
  })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Put(':examSetId')
  @UseInterceptors(new TrimInterceptor())
  @ResponseMessage('Sửa bộ đề thành công')
  async update(@Param('examSetId') examSetId: string, @Body() dto: UpdateExamSetDto) {
    return this.examSetService.update(examSetId, dto);
  }

  @SwaggerDoc({
    summary: 'Delete ExamSet',
    status: 200
  })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Delete(':examSetId')
  @ResponseMessage('Xóa thành công')
  async softDelete(@Param('examSetId') examSetId: string) {
    return this.examSetService.softDelete(examSetId);
  }
}
