import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { SortOrder, UserRole } from 'common/enums';
import { ResponseMessage, Roles } from 'common/decorators';
import { SwaggerDoc } from 'common/swagger';

import { CourseService } from '../services/course.service';
import { CreateCourseDto, CourseSearchDto } from '../dtos';
import { CourseSortBy } from '../enums/course-sort-by.enum';

@ApiBearerAuth()
@Controller('courses')
export class CourseController {
  constructor(private readonly courseService: CourseService) {}

  @SwaggerDoc({
    summary: 'Get All Courses',
    description: 'Retrieve courses with pagination, sorting, and optional name search.',
    status: 200
  })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({ name: 'search', required: false, type: String, description: 'Search by course name' })
  @ApiQuery({
    name: 'sortOrder',
    required: false,
    enum: SortOrder,
    description: 'Sort order (desc or asc).',
    example: SortOrder.DESC
  })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    enum: CourseSortBy,
    description: 'Sort field for courses.'
  })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Get()
  @ResponseMessage('Lấy danh sách môn học thành công')
  async findAll(@Query() query: CourseSearchDto) {
    return this.courseService.findAll(query);
  }

  @SwaggerDoc({
    summary: 'Create Course',
    bodyType: CreateCourseDto
  })
  @Roles(UserRole.ADMIN)
  @Post('')
  async create(@Body() dto: CreateCourseDto) {
    return this.courseService.create(dto);
  }
}
