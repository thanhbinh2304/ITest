import { Injectable, NotFoundException } from '@nestjs/common';
import { SAFE_MESSAGES } from 'common/constants';
import { paginate } from 'shared/helpers';

import { CourseRepository } from '../repositories/course.repository';
import { CreateCourseDto, UpdateCourseDto, CourseSearchDto } from '../dtos';

@Injectable()
export class CourseService {
  constructor(private readonly courseRepo: CourseRepository) {}

  async create(courseDto: CreateCourseDto) {
    return await this.courseRepo.create({
      name: courseDto.name,
      department: {
        connect: {
          departmentId: courseDto.departmentId
        }
      }
    });
  }

  async findAll(query: CourseSearchDto) {
    const [data, total] = await Promise.all([this.courseRepo.findMany(query), this.courseRepo.count(query)]);

    return paginate(data, total, query);
  }

  async findById(courseId: string) {
    return await this.courseRepo.findById(courseId);
  }

  async validateCourses(courseIds: string[]): Promise<{ courseId: string }[]> {
    if (courseIds.length === 0) {
      return [];
    }

    const courses = await this.courseRepo.findByIds(courseIds);

    if (courses.length !== courseIds.length) throw new NotFoundException(SAFE_MESSAGES.NOT_FOUND);

    return courses.map((c) => ({ courseId: c.courseId }));
  }
}
