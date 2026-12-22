import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';

import { TeacherService } from '../../../modules/teacher/services/teacher.service';
import { CourseService } from '../../../modules/course/services/course.service';
import { TeacherCourseRepository } from '../repositories/teacher-course.repository';
import { CreateTeacherCourseDto } from '../dtos';

@Injectable()
export class TeacherCourseService {
  constructor(
    private readonly teacherCourseRepo: TeacherCourseRepository,
    private readonly teacherService: TeacherService,
    private readonly courseService: CourseService
  ) {}

  async create(dto: CreateTeacherCourseDto) {
    const { teacherId, courseIds } = dto;

    // Validate teacher tồn tại
    const teacher = await this.teacherService.findById(teacherId);

    if (!teacher) {
      throw new NotFoundException('Giáo viên không tồn tại');
    }

    // Validate tất cả courses tồn tại
    if (courseIds.length === 0) {
      throw new BadRequestException('Danh sách môn học không được trống');
    }

    // Validate courses - throws NotFoundException nếu có môn không tồn tại
    await this.courseService.validateCourses(courseIds);

    // Create teacher-course records
    const result = await this.teacherCourseRepo.create(teacherId, courseIds);

    return {
      message: `Thêm thành công ${result.count} môn học cho giáo viên`,
      count: result.count
    };
  }

  async findCoursesByTeacherId(teacherId: string) {
    return this.teacherCourseRepo.findCoursesByTeacherId(teacherId);
  }
}
