import { Injectable } from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
import { PrismaService } from 'modules/prisma/prisma.service';

@Injectable()
export class TeacherCourseRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(teacherId: string, courseIds: string[]): Promise<Prisma.BatchPayload> {
    const data = courseIds.map((courseId) => ({
      teacherId,
      courseId
    }));

    return await this.prisma.teacherCourse.createMany({
      data,
      skipDuplicates: true // Bỏ qua bản ghi trùng
    });
  }

  async findCoursesByTeacherId(teacherId: string) {
    return this.prisma.teacherCourse.findMany({
      where: { teacherId },
      include: {
        course: true
      }
    });
  }
}
