import { Injectable } from '@nestjs/common';
import { PrismaService } from 'modules/prisma/prisma.service';
import { Prisma, Teacher } from 'generated/prisma/client';

import { UpdateTeacherDto } from '../dtos';

const TEACHER_WITH_PROFILE_SELECT = {
  teacherId: true,
  accountId: true,
  teacherCode: true,
  departmentId: true,
  account: {
    select: {
      profile: {
        select: {
          fullName: true
        }
      }
    }
  }
} satisfies Prisma.TeacherSelect;

export type TeacherWithProfile = Prisma.TeacherGetPayload<{
  select: typeof TEACHER_WITH_PROFILE_SELECT;
}>;

@Injectable()
export class TeacherRepository {
  constructor(private readonly prisma: PrismaService) {}

  async update(teacherId: string, data: UpdateTeacherDto): Promise<Teacher> {
    return await this.prisma.teacher.update({
      where: { teacherId },
      data
    });
  }

  async findById(teacherId: string): Promise<Teacher | null> {
    return await this.prisma.teacher.findUnique({
      where: { teacherId }
    });
  }

  async findByAccountId(accountId: string): Promise<Teacher | null> {
    return await this.prisma.teacher.findUnique({
      where: { accountId }
    });
  }

  async findAll(): Promise<TeacherWithProfile[]> {
    return await this.prisma.teacher.findMany({
      select: TEACHER_WITH_PROFILE_SELECT
    });
  }

  async findIdByAccountId(accountId: string): Promise<string | null> {
    const teacher = await this.prisma.teacher.findUnique({
      where: { accountId },
      select: { teacherId: true }
    });
    return teacher ? teacher.teacherId : null;
  }

  async findExistingTeacherCode(teacherCodes: string[]): Promise<{ teacherCode: string }[] | []> {
    return await this.prisma.teacher.findMany({
      where: { teacherCode: { in: teacherCodes } },
      select: { teacherCode: true }
    });
  }

  async findTeacherIdByAccountId(accountId: string) {
    const teacher = await this.prisma.teacher.findUnique({
      where: { accountId },
      select: { teacherId: true }
    });

    return teacher?.teacherId ?? null;
  }
}
