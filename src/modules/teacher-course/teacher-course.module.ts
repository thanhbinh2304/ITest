import { Module } from '@nestjs/common';

import { TeacherModule } from '../teacher/teacher.module';
import { CourseModule } from '../course/course.module';

import { TeacherCourseController } from './controllers/teacher-course.controller';
import { TeacherCourseService } from './services/teacher-course.service';
import { TeacherCourseRepository } from './repositories/teacher-course.repository';

@Module({
  imports: [TeacherModule, CourseModule],
  controllers: [TeacherCourseController],
  providers: [TeacherCourseService, TeacherCourseRepository]
})
export class TeacherCourseModule {}
