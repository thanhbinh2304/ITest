import { Injectable } from '@nestjs/common';
import { PrismaService } from 'modules/prisma/prisma.service';
import { ExamSession, Prisma } from 'generated/prisma/client';
import { ExamSessionStatus, ExamSessionStatus as PrismaExamSessionStatus, ExamStatus } from 'generated/prisma/enums';

import { CreateExamSessionDto, ExamSessionCompactSearchDto, ExamSessionSearchDto } from '../dtos';

@Injectable()
export class ExamSessionRepository {
  constructor(private readonly prisma: PrismaService) {}

  private pickRandomExam<T>(exams: T[]): T | null {
    if (!Array.isArray(exams) || exams.length === 0) {
      return null;
    }

    return exams[Math.floor(Math.random() * exams.length)];
  }

  private buildWhere(query: ExamSessionSearchDto): Prisma.ExamSessionWhereInput {
    const { search, date, status } = query;

    const where: Prisma.ExamSessionWhereInput = {
      ...(search && {
        examSessionCode: { contains: search, mode: 'insensitive' }
      }),
      ...(status && { status })
    };

    if (date) {
      const dateValue = new Date(date);
      const startOfDay = new Date(dateValue);
      startOfDay.setUTCHours(0, 0, 0, 0);
      const endOfDay = new Date(dateValue);
      endOfDay.setUTCHours(23, 59, 59, 999);

      where.date = {
        gte: startOfDay,
        lte: endOfDay
      };
    }

    return where;
  }

  private buildStudentWhere(query: ExamSessionSearchDto): Prisma.ExamSessionWhereInput {
    const { search, status, date } = query;

    const where: Prisma.ExamSessionWhereInput = {
      ...(search && {
        examSessionCode: { contains: search, mode: 'insensitive' }
      }),
      ...(status && { status })
    };

    if (date) {
      const dateValue = new Date(date);
      const startOfDay = new Date(dateValue);
      startOfDay.setUTCHours(0, 0, 0, 0);
      const endOfDay = new Date(dateValue);
      endOfDay.setUTCHours(23, 59, 59, 999);
      where.date = { gte: startOfDay, lte: endOfDay };
    }

    return where;
  }

  // async findManyByStudentCode(studentCode: string, studentId: string, query: ExamSessionSearchDto) {
  //   const { skip, limit, sortBy, sortOrder } = query;

  //   return this.prisma.examSession.findMany({
  //     where: {
  //       ...this.buildStudentWhere(query),
  //       examRegistrations: {
  //         some: {
  //           status: ExamRegistrationStatusType.REGISTERED,
  //           studentCode: { equals: studentCode, mode: 'insensitive' }
  //         }
  //       }
  //     },
  //     skip,
  //     take: limit,
  //     orderBy: { [sortBy]: sortOrder },
  //     include: {
  //       examAttempts: {
  //         where: { studentId },
  //         select: { status: true },
  //         take: 1
  //       }
  //     }
  //   });
  // }

  // async countByStudentCode(studentCode: string, query: ExamSessionSearchDto): Promise<number> {
  //   return this.prisma.examSession.count({
  //     where: {
  //       ...this.buildStudentWhere(query), // ← dùng buildStudentWhere
  //       examRegistrations: {
  //         some: {
  //           status: ExamRegistrationStatusType.REGISTERED,
  //           studentCode: { equals: studentCode, mode: 'insensitive' }
  //         }
  //       }
  //     }
  //   });
  // }

  async findManyByStudentCode(studentCode: string, studentId: string, query: ExamSessionSearchDto) {
    const { skip, limit, sortBy, sortOrder, search, status, date } = query;

    const allowedSortFields: Record<string, string> = {
      date: 'es.date',
      examSessionCode: 'es.exam_session_code',
      status: 'es.status'
    };
    const sortField = allowedSortFields[sortBy] ?? 'es.date';
    const sortDir = sortOrder === 'desc' ? Prisma.sql`DESC` : Prisma.sql`ASC`;

    const extraConditions = this.buildStudentExtraConditions({ search, status, date });

    const extraWhere = extraConditions.length > 0 ? Prisma.join(extraConditions, ' ') : Prisma.empty;

    return this.prisma.$queryRaw<
      Array<{
        examSessionId: string;
        examSessionCode: string;
        examSetId: string;
        date: Date;
        room: string;
        duration: number;
        status: string;
        isCameraRequired: boolean;
        isLocked: boolean;
        createdBy: string;
        attemptStatus: string | null;
        isAccessGranted: boolean;
      }>
    >`
    SELECT
      es.exam_session_id    AS "examSessionId",
      es.exam_session_code  AS "examSessionCode",
      es.exam_set_id        AS "examSetId",
      es.date,
      es.room,
      es.duration,
      es.status,
      es.is_camera_required AS "isCameraRequired",
      es.is_locked          AS "isLocked",
      es.created_by         AS "createdBy",
      ea.status             AS "attemptStatus",
      er.is_access_granted  AS "isAccessGranted"
    FROM exam_sessions es
    INNER JOIN exam_registrations er
      ON er.exam_session_id = es.exam_session_id
      AND er.student_code ILIKE ${studentCode}
      AND er.status = 'REGISTERED'
    LEFT JOIN LATERAL (
      SELECT status FROM exam_attempts
      WHERE student_id = ${studentId}
        AND exam_session_id = es.exam_session_id
      ORDER BY start_time DESC
      LIMIT 1
    ) ea ON true
    WHERE 1=1
    ${extraWhere}
    ORDER BY ${Prisma.raw(sortField)} ${sortDir}
    LIMIT ${limit}
    OFFSET ${skip}
  `;
  }

  async countByStudentCode(studentCode: string, query: ExamSessionSearchDto): Promise<number> {
    const { search, status, date } = query;

    const extraConditions = this.buildStudentExtraConditions({ search, status, date });

    const extraWhere = extraConditions.length > 0 ? Prisma.join(extraConditions, ' ') : Prisma.empty;

    const result = await this.prisma.$queryRaw<[{ count: bigint }]>`
    SELECT COUNT(*) AS count
    FROM exam_sessions es
    INNER JOIN exam_registrations er
      ON er.exam_session_id = es.exam_session_id
      AND er.student_code ILIKE ${studentCode}
      AND er.status = 'REGISTERED'
    WHERE 1=1
    ${extraWhere}
  `;

    return Number(result[0].count);
  }

  /**
   * Build extra conditions dùng chung cho cả findMany và count
   * tránh duplicate logic
   */
  private buildStudentExtraConditions({
    search,
    status,
    date
  }: {
    search?: string;
    status?: string;
    date?: string;
  }): Prisma.Sql[] {
    const conditions: Prisma.Sql[] = [];

    if (search) {
      conditions.push(Prisma.sql`AND es.exam_session_code ILIKE ${'%' + search + '%'}`);
    }

    if (status) {
      conditions.push(Prisma.sql`AND es.status = ${status}`);
    }

    if (date) {
      const dateValue = new Date(date);
      const start = new Date(dateValue);
      start.setUTCHours(0, 0, 0, 0);
      const end = new Date(dateValue);
      end.setUTCHours(23, 59, 59, 999);
      conditions.push(Prisma.sql`AND es.date BETWEEN ${start} AND ${end}`);
    }

    return conditions;
  }

  private buildCompactWhere(query: ExamSessionCompactSearchDto): Prisma.ExamSessionWhereInput {
    const { examSessionCode } = query;

    return {
      ...(examSessionCode && {
        examSessionCode: { contains: examSessionCode, mode: 'insensitive' }
      })
    };
  }

  async create(data: CreateExamSessionDto, createdBy: string): Promise<ExamSession> {
    return await this.prisma.examSession.create({
      data: {
        ...data,
        createdBy
      }
    });
  }

  async createMany(data: CreateExamSessionDto[], createdBy: string): Promise<Prisma.BatchPayload> {
    return await this.prisma.examSession.createMany({
      data: data.map((item) => ({
        examSessionCode: item.examSessionCode,
        examSetId: item.examSetId,
        duration: item.duration,
        date: item.date,
        room: item.room,
        createdBy,
        isCameraRequired: item.isCameraRequired
      }))
    });
  }

  async findById(examSessionId: string): Promise<ExamSession | null> {
    return await this.prisma.examSession.findUnique({
      where: { examSessionId }
    });
  }

  async findDetailSummaryById(examSessionId: string) {
    return await this.prisma.examSession.findUnique({
      where: { examSessionId },
      select: {
        examSessionCode: true,
        date: true,
        room: true,
        duration: true,
        status: true,
        isLocked: true,
        isCameraRequired: true,
        examSessionTeachers: {
          select: {
            teacher: {
              select: {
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
        }
      }
    });
  }

  async existsById(examSessionId: string): Promise<boolean> {
    const count = await this.prisma.examSession.count({
      where: { examSessionId }
    });

    return count > 0;
  }

  async findStatusById(examSessionId: string): Promise<ExamSessionStatus | null> {
    const examSession = await this.prisma.examSession.findUnique({
      where: { examSessionId },
      select: {
        status: true
      }
    });
    return examSession ? examSession.status : null;
  }

  async updateById(examSessionId: string, data: Prisma.ExamSessionUpdateInput): Promise<ExamSession> {
    const { status, ...rest } = data;

    return await this.prisma.examSession.update({
      where: { examSessionId },
      data: {
        ...rest,
        ...(status !== undefined && { status: status as unknown as PrismaExamSessionStatus })
      }
    });
  }

  async findDetailById(examSessionId: string) {
    const examSession = await this.prisma.examSession.findUnique({
      where: { examSessionId },
      include: {
        examSet: {
          include: {
            exams: {
              where: { deletedAt: null },
              select: {
                examId: true
              }
            }
          }
        }
      }
    });

    if (!examSession) return null;

    // Lấy random một examId từ danh sách exams
    const exams = examSession.examSet.exams;
    const randomExamId = exams[Math.floor(Math.random() * exams.length)].examId;

    return {
      ...examSession,
      randomExamId
    };
  }

  async findDetailWithStudent(examSessionId: string, studentId: string, studentCode: string) {
    const examSession = await this.prisma.examSession.findUnique({
      where: { examSessionId },
      include: {
        examSet: {
          include: {
            exams: {
              select: {
                examId: true,
                deletedAt: true,
                status: true,
                examCodes: true,
                title: true,
                examSetId: true,
                parts: {
                  orderBy: { partIndex: 'asc' },
                  select: {
                    partId: true,
                    partIndex: true,
                    content: true,
                    mediaUrls: true,
                    questionGroup: {
                      orderBy: { groupIndex: 'asc' },
                      select: {
                        groupId: true,
                        groupIndex: true,
                        instruction: true,
                        mediaUrls: true,
                        questions: {
                          orderBy: { questionNumber: 'asc' },
                          select: {
                            questionId: true,
                            questionNumber: true,
                            questionType: true,
                            content: true,
                            options: true
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        },
        examRegistrations: {
          where: {
            studentCode: { equals: studentCode, mode: 'insensitive' }
          }
        },
        examAttempts: {
          where: {
            studentId
          },
          orderBy: {
            startTime: 'desc'
          },
          take: 1
        }
      }
    });

    if (!examSession) return null;

    // Chỉ giao đề chưa xóa mềm và đã được duyệt cho lượt mới (đề cũ vẫn có trong danh sách để vào lại)
    const randomExam = this.pickRandomExam(
      examSession.examSet.exams.filter((exam) => !exam.deletedAt && exam.status === ExamStatus.ACCEPTED)
    );

    return {
      ...examSession,
      randomExamId: randomExam?.examId ?? null,
      examDetail: randomExam
    };
  }

  async findWithStudentRegistration({ examSessionId, studentCode }: { examSessionId: string; studentCode: string }) {
    return await this.prisma.examSession.findUnique({
      where: { examSessionId },
      include: {
        examRegistrations: {
          where: {
            studentCode: { equals: studentCode, mode: 'insensitive' }
          }
        }
      }
    });
  }

  async findMany(query: ExamSessionSearchDto): Promise<ExamSession[] | []> {
    const { skip, limit, sortBy, sortOrder } = query;

    return this.prisma.examSession.findMany({
      where: this.buildWhere(query),
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder }
    });
  }

  async findManyCompact(query: ExamSessionCompactSearchDto) {
    const { skip, limit } = query;

    return this.prisma.examSession.findMany({
      where: this.buildCompactWhere(query),
      skip,
      take: limit,
      select: {
        examSessionId: true,
        examSessionCode: true
      },
      orderBy: {
        examSessionCode: 'asc'
      }
    });
  }

  async findManyByTeacherId(teacherId: string, query: ExamSessionSearchDto) {
    const { skip, limit, sortBy, sortOrder } = query;

    return this.prisma.examSession.findMany({
      where: {
        ...this.buildWhere(query),
        examSet: {
          ...((query as { courseId?: string }).courseId && { courseId: (query as { courseId?: string }).courseId }),
          course: {
            teacherCourses: {
              some: {
                teacherId
              }
            }
          }
        }
      },
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder }
    });
  }

  async count(query: ExamSessionSearchDto): Promise<number> {
    return this.prisma.examSession.count({
      where: this.buildWhere(query)
    });
  }

  async countCompact(query: ExamSessionCompactSearchDto): Promise<number> {
    return this.prisma.examSession.count({
      where: this.buildCompactWhere(query)
    });
  }

  async countByTeacherId(teacherId: string, query: ExamSessionSearchDto): Promise<number> {
    return this.prisma.examSession.count({
      where: {
        ...this.buildWhere(query),
        examSet: {
          ...((query as { courseId?: string }).courseId && { courseId: (query as { courseId?: string }).courseId }),
          course: {
            teacherCourses: {
              some: {
                teacherId
              }
            }
          }
        }
      }
    });
  }
}
