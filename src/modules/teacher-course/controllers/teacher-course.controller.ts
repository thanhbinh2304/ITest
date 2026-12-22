import { UserRole } from 'common/enums';
import { Controller, Post, Body, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SwaggerDoc } from 'common/swagger';
import { ResponseMessage, User, Roles } from 'common/decorators';
import { IAccountRequest } from 'shared/interfaces';

import { TeacherCourseService } from '../services/teacher-course.service';
import { CreateTeacherCourseDto } from '../dtos';

@ApiTags('Teacher Courses')
@ApiBearerAuth()
@Controller('teacher-courses')
export class TeacherCourseController {
  constructor(private readonly teacherCourseService: TeacherCourseService) {}

  @SwaggerDoc({
    summary: 'Assign one or more courses to a teacher',
    description: 'Assign one or multiple courses to a teacher. Duplicate entries are automatically skipped.',
    bodyType: CreateTeacherCourseDto,
    status: 201
  })
  @Roles(UserRole.ADMIN)
  @Post()
  async create(@Body() dto: CreateTeacherCourseDto) {
    return this.teacherCourseService.create(dto);
  }

  @SwaggerDoc({
    summary: 'Get my courses',
    description: 'Retrieve the list of courses assigned to the currently authenticated teacher.',
    status: 200
  })
  @Roles(UserRole.TEACHER)
  @Get('me')
  @ResponseMessage('Lấy ra danh sách thành công')
  async getMyCourses(@User() account: IAccountRequest) {
    return this.teacherCourseService.findCoursesByTeacherId(account.numberCode!);
  }
}
