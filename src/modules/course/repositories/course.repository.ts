import { Injectable } from '@nestjs/common';
import { Course, Prisma } from 'generated/prisma/client';
import { PrismaService } from 'modules/prisma/prisma.service';

import { CourseSearchDto } from '../dtos';

@Injectable()
export class CourseRepository {
  constructor(private readonly prisma: PrismaService) {}

  private buildWhere(query: CourseSearchDto): Prisma.CourseWhereInput {
    const { search } = query;

    return {
      ...(search && {
        name: { contains: search, mode: 'insensitive' }
      })
    };
  }

  async create(data: Prisma.CourseCreateInput): Promise<Course> {
    return this.prisma.course.create({
      data
    });
  }

  async findByIds(courseIds: string[]): Promise<Course[]> {
    return await this.prisma.course.findMany({
      where: { courseId: { in: courseIds } }
    });
  }

  async findById(courseId: string): Promise<Course | null> {
    return await this.prisma.course.findUnique({
      where: { courseId }
    });
  }

  async findMany(query: CourseSearchDto): Promise<Course[]> {
    const { skip, limit, sortBy, sortOrder } = query;
    const where = this.buildWhere(query);

    return this.prisma.course.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder }
    });
  }

  async count(query: CourseSearchDto): Promise<number> {
    return this.prisma.course.count({
      where: this.buildWhere(query)
    });
  }
}
