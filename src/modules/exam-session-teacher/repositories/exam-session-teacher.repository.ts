import { Injectable } from '@nestjs/common';
import { ExamSessionTeacher, Prisma } from 'generated/prisma/client';
import { PrismaService } from 'modules/prisma/prisma.service';

import { StatusFilter } from '../types';
import { findActiveAssignmentsWithSchedule } from '../utils/schedule-conflict';

@Injectable()
export class ExamSessionTeacherRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: Prisma.ExamSessionTeacherCreateInput): Promise<ExamSessionTeacher> {
    return await this.prisma.examSessionTeacher.create({ data });
  }

  async createMany(data: Prisma.ExamSessionTeacherCreateManyInput[]): Promise<Prisma.BatchPayload> {
    return await this.prisma.examSessionTeacher.createMany({ data });
  }

  async findExamSessionById(examSessionId: string) {
    return await this.prisma.examSession.findUnique({
      where: { examSessionId },
      select: {
        examSessionId: true,
        date: true,
        duration: true,
        status: true
      }
    });
  }

  async findActiveAssignmentsWithSchedule(teacherIds: string[], excludeExamSessionId?: string) {
    return findActiveAssignmentsWithSchedule(this.prisma, teacherIds, excludeExamSessionId);
  }

  async findAssignmentWithSessionStatus(examSessionTeacherId: string) {
    return await this.prisma.examSessionTeacher.findUnique({
      where: { examSessionTeacherId },
      select: { examSessionTeacherId: true, examSession: { select: { status: true } } }
    });
  }

  async findExamSessionStatusById(examSessionId: string) {
    return await this.prisma.examSession.findUnique({
      where: { examSessionId },
      select: {
        status: true
      }
    });
  }

  async findByExamSessionId(examSessionId: string): Promise<ExamSessionTeacher[]> {
    return await this.prisma.examSessionTeacher.findMany({
      where: { examSessionId },
      include: {
        examSession: {
          select: {
            examSessionCode: true,
            date: true,
            room: true
          }
        },
        teacher: {
          select: {
            teacherId: true,
            teacherCode: true,
            account: {
              select: {
                profile: {
                  select: {
                    fullName: true
                  }
                }
              }
            }
          }
        }
      }
    });
  }

  async existsTeacher(teacherId: string): Promise<boolean> {
    const teacher = await this.prisma.teacher.findUnique({
      where: { teacherId },
      select: { teacherId: true }
    });

    return !!teacher;
  }

  async findByExamSessionIdAndTeacherId(examSessionId: string, teacherId: string) {
    return await this.prisma.examSessionTeacher.findFirst({
      where: {
        examSessionId,
        teacherId
      },
      select: {
        examSessionTeacherId: true
      }
    });
  }

  async findByExamSessionIdAndTeacherIds(examSessionId: string, teacherIds: string[]) {
    return await this.prisma.examSessionTeacher.findMany({
      where: {
        examSessionId,
        teacherId: {
          in: teacherIds
        }
      },
      select: {
        examSessionTeacherId: true,
        teacherId: true
      }
    });
  }

  async findTeacherConflictAtSameDate(examSessionId: string, teacherId: string, date: Date) {
    return await this.prisma.examSessionTeacher.findFirst({
      where: {
        teacherId,
        examSessionId: {
          not: examSessionId
        },
        examSession: {
          date
        }
      },
      select: {
        examSessionId: true,
        examSession: {
          select: {
            examSessionCode: true,
            date: true
          }
        }
      }
    });
  }

  async findTeacherConflictsAtSameDate(examSessionId: string, teacherIds: string[], date: Date) {
    return await this.prisma.examSessionTeacher.findMany({
      where: {
        teacherId: {
          in: teacherIds
        },
        examSessionId: {
          not: examSessionId
        },
        examSession: {
          date
        }
      },
      select: {
        teacherId: true,
        examSessionId: true,
        examSession: {
          select: {
            examSessionCode: true,
            date: true
          }
        }
      }
    });
  }

  async findInvigilatorAssignment(examSessionId: string, invigilatorAccountId: string, statusFilter?: StatusFilter) {
    const examSessionFilter = statusFilter
      ? {
          examSession: {
            status: statusFilter.type === 'allow' ? { in: statusFilter.statuses } : { notIn: statusFilter.statuses }
          }
        }
      : {};

    return await this.prisma.examSessionTeacher.findFirst({
      where: {
        examSessionId,
        teacher: {
          accountId: invigilatorAccountId
        },
        ...examSessionFilter
      },
      select: { examSessionTeacherId: true }
    });
  }

  async deleteById(examSessionTeacherId: string): Promise<ExamSessionTeacher> {
    return await this.prisma.examSessionTeacher.delete({
      where: { examSessionTeacherId }
    });
  }

  async isTeacherAssignedToSession(teacherAccountId: string, examSessionId: string) {
    const count = await this.prisma.examSessionTeacher.count({
      where: {
        examSessionId,
        teacher: {
          accountId: teacherAccountId
        }
      }
    });

    return count > 0;
  }
}
