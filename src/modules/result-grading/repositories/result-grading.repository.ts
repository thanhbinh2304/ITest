import { Injectable } from '@nestjs/common';
import { Prisma, ResultGradingRole, ResultStatus } from 'generated/prisma/client';
import { PrismaService } from 'modules/prisma/prisma.service';

import { ResultGradingSearchDto } from '../dtos';

export type ResultGradingListItem = {
  resultGradingId: string;
  role: string;
  status: string;
  totalScore: number | null;
  studentCode: string;
  studentFullName: string | null;
  examSessionCode: string;
};
@Injectable()
export class ResultGradingRepository {
  constructor(private readonly prisma: PrismaService) {}

  async createMany(data: Prisma.ResultGradingCreateManyInput[]): Promise<Prisma.BatchPayload> {
    return this.prisma.resultGrading.createMany({ data });
  }

  async findResultIdsByExamSessionCode(examSessionCode: string) {
    return this.prisma.result.findMany({
      where: {
        examAttempt: {
          examSession: {
            examSessionCode
          }
        }
      },
      select: {
        resultId: true
      }
    });
  }

  async findTeachersByIds(teacherIds: string[]) {
    if (teacherIds.length === 0) {
      return [];
    }

    return this.prisma.teacher.findMany({
      where: {
        teacherId: {
          in: teacherIds
        }
      },
      select: {
        teacherId: true
      }
    });
  }

  async findByResultIdsAndTeacherIdsAndRole(resultIds: string[], teacherIds: string[], role: ResultGradingRole) {
    return this.prisma.resultGrading.findMany({
      where: {
        resultId: {
          in: resultIds
        },
        role,
        teacherId: {
          in: teacherIds
        }
      },
      select: {
        resultGradingId: true,
        teacherId: true
      }
    });
  }

  async reassignTeacherByResultIdsAndRole(
    resultIds: string[],
    oldTeacherId: string,
    newTeacherId: string,
    role: ResultGradingRole
  ) {
    return this.prisma.resultGrading.updateMany({
      where: {
        resultId: {
          in: resultIds
        },
        teacherId: oldTeacherId,
        role
      },
      data: {
        teacherId: newTeacherId
      }
    });
  }

  async findByIdAndTeacherId(resultGradingId: string, teacherId: string) {
    return this.prisma.resultGrading.findFirst({
      where: {
        resultGradingId,
        teacherId
      },
      select: {
        resultGradingId: true,
        resultId: true,
        role: true,
        status: true
      }
    });
  }

  async updateStatusByIdAndTeacherId(
    resultGradingId: string,
    teacherId: string,
    status: Prisma.EnumGradingStatusFieldUpdateOperationsInput['set']
  ) {
    return await this.prisma.resultGrading.updateMany({
      where: {
        resultGradingId,
        teacherId
      },
      data: {
        status
      }
    });
  }

  async findExamSessionByCode(examSessionCode: string) {
    return this.prisma.examSession.findUnique({
      where: { examSessionCode },
      select: {
        examSessionId: true,
        examSessionCode: true
      }
    });
  }

  async isTeacherTeachingExamSessionCourse(examSessionCode: string, teacherId: string) {
    const session = await this.prisma.examSession.findFirst({
      where: {
        examSessionCode,
        examSet: {
          course: {
            teacherCourses: {
              some: {
                teacherId
              }
            }
          }
        }
      },
      select: {
        examSessionId: true
      }
    });

    return Boolean(session);
  }

  async findPublishedScoresByExamSessionCode(examSessionCode: string, teacherId?: string) {
    return this.prisma.result.findMany({
      where: {
        status: ResultStatus.PUBLISHED,
        examAttempt: {
          examSession: {
            examSessionCode,
            ...(teacherId
              ? {
                  examSet: {
                    course: {
                      teacherCourses: {
                        some: {
                          teacherId
                        }
                      }
                    }
                  }
                }
              : {})
          }
        }
      },
      select: {
        resultId: true,
        scoreDetail: true,
        status: true,
        examAttempt: {
          select: {
            studentId: true,
            student: {
              select: {
                studentCode: true,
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
            },
            examSession: {
              select: {
                examSessionId: true,
                examSessionCode: true,
                examSet: {
                  select: {
                    course: {
                      select: {
                        courseId: true,
                        name: true
                      }
                    }
                  }
                }
              }
            }
          }
        }
      },
      orderBy: [
        {
          examAttempt: {
            student: {
              studentCode: 'asc'
            }
          }
        }
      ]
    });
  }

  private buildExtraConditions(query: ResultGradingSearchDto): Prisma.Sql[] {
    const { search, examSessionCode, status } = query;
    const conditions: Prisma.Sql[] = [];

    if (status) {
      conditions.push(Prisma.sql`AND rg.status = ${status}`);
    }

    if (examSessionCode) {
      conditions.push(Prisma.sql`
        AND sess.exam_session_code ILIKE ${examSessionCode + '%'}
      `);
    }

    if (search) {
      conditions.push(Prisma.sql`
        AND (
          s.student_code ILIKE ${search + '%'}
          OR sp.full_name ILIKE ${search + '%'}
        )
      `);
    }

    return conditions;
  }

  async findManyWithCount(query: ResultGradingSearchDto): Promise<{
    data: ResultGradingListItem[];
    total: number;
  }> {
    const { skip, limit, sortOrder } = query;
    const sortDir = sortOrder === 'desc' ? Prisma.sql`DESC` : Prisma.sql`ASC`;

    const conditions = this.buildExtraConditions(query);
    const extraConditions = conditions.length > 0 ? Prisma.join(conditions, ' ') : Prisma.empty;

    const [rows, countResult] = await Promise.all([
      this.prisma.$queryRaw<
        Array<{
          result_grading_id: string;
          role: string;
          status: string;
          total_score: number | null;
          student_code: string;
          student_full_name: string | null;
          exam_session_code: string;
        }>
      >`
        SELECT
          rg.result_grading_id,
          rg.role,
          rg.status,
          rg.total_score,
          s.student_code,
          sp.full_name      AS student_full_name,
          sess.exam_session_code
 
        FROM result_gradings rg
 
        INNER JOIN results r          ON r.result_id          = rg.result_id
        INNER JOIN exam_attempts eat  ON eat.exam_attempt_id  = r.exam_attempt_id
        INNER JOIN students s         ON s.student_id         = eat.student_id
        INNER JOIN accounts sa        ON sa.account_id        = s.account_id
        LEFT  JOIN profiles sp        ON sp.account_id        = sa.account_id
        INNER JOIN exam_sessions sess ON sess.exam_session_id = eat.exam_session_id
 
        WHERE 1=1
        ${extraConditions}
 
        ORDER BY rg.graded_at ${sortDir}
        LIMIT ${limit}
        OFFSET ${skip}
      `,

      this.prisma.$queryRaw<[{ count: bigint }]>`
        SELECT COUNT(*) AS count
        FROM result_gradings rg
 
        INNER JOIN results r          ON r.result_id          = rg.result_id
        INNER JOIN exam_attempts eat  ON eat.exam_attempt_id  = r.exam_attempt_id
        INNER JOIN students s         ON s.student_id         = eat.student_id
        INNER JOIN accounts sa        ON sa.account_id        = s.account_id
        LEFT  JOIN profiles sp        ON sp.account_id        = sa.account_id
        INNER JOIN exam_sessions sess ON sess.exam_session_id = eat.exam_session_id
 
        WHERE 1=1
        ${extraConditions}
      `
    ]);

    return {
      data: rows.map((row) => ({
        resultGradingId: row.result_grading_id,
        role: row.role,
        status: row.status,
        totalScore: row.total_score,
        studentCode: row.student_code,
        studentFullName: row.student_full_name,
        examSessionCode: row.exam_session_code
      })),
      total: Number(countResult[0].count)
    };
  }

  async findByTeacherId(teacherId: string, query: ResultGradingSearchDto) {
    const { skip, limit, sortOrder } = query;

    const conditions = this.buildExtraConditions(query);
    const extraConditions = conditions.length > 0 ? Prisma.join(conditions, ' ') : Prisma.empty;

    const sortDir = sortOrder === 'desc' ? Prisma.sql`DESC` : Prisma.sql`ASC`;

    const [rows, countResult] = await Promise.all([
      this.prisma.$queryRaw<
        Array<{
          result_grading_id: string;
          result_id: string;
          role: string;
          status: string;
          graded_at: Date;
          total_score: number | null;
          student_code: string;
          student_full_name: string | null;
          exam_session_code: string;
        }>
      >`
      SELECT
        rg.result_grading_id,
        rg.result_id,
        rg.role,
        rg.status,
        rg.graded_at,
        rg.total_score,
        s.student_code,
        er.full_name        AS student_full_name,
        sess.exam_session_code

      FROM result_gradings rg

      INNER JOIN results r          ON r.result_id          = rg.result_id
      INNER JOIN exam_attempts eat  ON eat.exam_attempt_id  = r.exam_attempt_id
      INNER JOIN students s         ON s.student_id         = eat.student_id
      INNER JOIN exam_sessions sess ON sess.exam_session_id = eat.exam_session_id
      LEFT  JOIN exam_registrations er
        ON er.student_code    = s.student_code
        AND er.exam_session_id = eat.exam_session_id

      WHERE rg.teacher_id = ${teacherId}
      ${extraConditions}

      ORDER BY rg.graded_at ${sortDir}
      LIMIT ${limit}
      OFFSET ${skip}
    `,

      this.prisma.$queryRaw<[{ count: bigint }]>`
      SELECT COUNT(*) AS count
      FROM result_gradings rg

      INNER JOIN results r          ON r.result_id          = rg.result_id
      INNER JOIN exam_attempts eat  ON eat.exam_attempt_id  = r.exam_attempt_id
      INNER JOIN students s         ON s.student_id         = eat.student_id
      INNER JOIN exam_sessions sess ON sess.exam_session_id = eat.exam_session_id
      LEFT  JOIN exam_registrations er
        ON er.student_code    = s.student_code
        AND er.exam_session_id = eat.exam_session_id

      WHERE rg.teacher_id = ${teacherId}
      ${extraConditions}
    `
    ]);

    return {
      data: rows.map((row) => ({
        resultGradingId: row.result_grading_id,
        resultId: row.result_id,
        role: row.role,
        status: row.status,
        gradedAt: row.graded_at,
        totalScore: row.total_score,
        studentCode: row.student_code,
        studentFullName: row.student_full_name,
        examSessionCode: row.exam_session_code
      })),
      total: Number(countResult[0].count)
    };
  }
}
