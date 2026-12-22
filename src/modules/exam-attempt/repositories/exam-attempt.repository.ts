import { Injectable } from '@nestjs/common';
import { ExamAttemptStatus } from 'generated/prisma/enums';
import { PrismaService } from 'modules/prisma/prisma.service';
import { ExamAttempt, Prisma } from 'generated/prisma/client';

import { CreateExamAttemptDto, ExamAttemptBySessionSearchDto } from '../dtos';

type ExamAttemptRow = {
  examAttemptId: string;
  studentId: string;
  examSessionId: string;
  examId: string;
  status: string;
  warningCount: number;
  ip: string;
  startTime: Date;
  endTime: Date | null;
  fraudLevel: string | null;
  lastResumedAt: Date | null;
  consumedTime: number;
  candidateNumber: string | null;
  studentCode: string;
  fullName: string | null;
};

@Injectable()
export class ExamAttemptRepository {
  constructor(private readonly prisma: PrismaService) {}

  private buildWhereSqlBySession(examSessionId: string, query: ExamAttemptBySessionSearchDto): Prisma.Sql {
    const statusFilter = query.status
      ? Prisma.sql`AND ea.status = CAST(${query.status} AS "ExamAttemptStatus")`
      : Prisma.empty;
    const fraudLevelFilter = query.fraudLevel
      ? Prisma.sql`AND ea.fraud_level = CAST(${query.fraudLevel} AS "FraudLevel")`
      : Prisma.empty;

    return Prisma.sql`
      ea.exam_session_id = ${examSessionId}
      ${statusFilter}
      ${fraudLevelFilter}
    `;
  }

  private buildWhereInputBySession(
    examSessionId: string,
    query: ExamAttemptBySessionSearchDto
  ): Prisma.ExamAttemptWhereInput {
    const where: Prisma.ExamAttemptWhereInput = {
      examSessionId
    };

    if (query.status) {
      where.status = query.status;
    }

    if (query.fraudLevel) {
      where.fraudLevel = query.fraudLevel;
    }

    return where;
  }

  async create(data: CreateExamAttemptDto): Promise<ExamAttempt> {
    return await this.prisma.examAttempt.create({ data });
  }

  async findStudentExamIdsByExamSessionId(
    examSessionId: string
  ): Promise<Array<{ studentId: string; examId: string }>> {
    const studentIds = await this.prisma.examAttempt.findMany({
      where: { examSessionId, status: ExamAttemptStatus.IN_PROGRESS },
      select: {
        studentId: true,
        examId: true
      }
    });
    return studentIds;
  }

  async findByStudentIdExamSessionIdAndStatus(studentId: string, examSessionId: string, status: ExamAttemptStatus) {
    return this.prisma.examAttempt.findFirst({
      where: {
        studentId,
        examSessionId,
        status
      }
    });
  }

  async findByStudentIdAndExamSessionId(studentId: string, examSessionId: string) {
    return this.prisma.examAttempt.findFirst({
      where: {
        studentId,
        examSessionId
      }
    });
  }

  async findByStudentIdAndExamSessionIdWithSessionStatus(studentId: string, examSessionId: string) {
    return this.prisma.examAttempt.findFirst({
      where: {
        studentId,
        examSessionId
      },
      include: {
        examSession: {
          select: {
            status: true,
            duration: true,
            date: true
          }
        }
      }
    });
  }

  async findById(examAttemptId: string) {
    return this.prisma.examAttempt.findUnique({
      where: {
        examAttemptId
      }
    });
  }

  async update(examAttemptId: string, data: Prisma.ExamAttemptUpdateInput): Promise<ExamAttempt> {
    return await this.prisma.examAttempt.update({
      where: {
        examAttemptId
      },
      data
    });
  }

  async findByExamSessionIdAndStudentIds(examSessionId: string, studentIds: string[]) {
    return await this.prisma.examAttempt.findMany({
      where: {
        examSessionId,
        studentId: {
          in: studentIds
        }
      },
      select: {
        examAttemptId: true,
        studentId: true,
        examId: true,
        status: true,
        startTime: true,
        lastResumedAt: true,
        consumedTime: true
      }
    });
  }

  async findSubmittableByExamSessionId(examSessionId: string) {
    return await this.prisma.examAttempt.findMany({
      where: {
        examSessionId,
        status: {
          in: [ExamAttemptStatus.IN_PROGRESS, ExamAttemptStatus.DISCONNECTED, ExamAttemptStatus.PAUSE]
        }
      },
      select: {
        examAttemptId: true,
        studentId: true,
        examId: true,
        status: true,
        startTime: true,
        lastResumedAt: true,
        consumedTime: true
      }
    });
  }

  async findNonCompletedByExamSessionId(examSessionId: string) {
    const completedStatus = 'COMPLETED' as unknown as ExamAttemptStatus;

    return await this.prisma.examAttempt.findMany({
      where: {
        examSessionId,
        status: {
          not: completedStatus
        }
      },
      select: {
        examAttemptId: true,
        studentId: true,
        status: true,
        startTime: true,
        lastResumedAt: true,
        consumedTime: true
      }
    });
  }

  async isStudentEscaped(studentId: string, examSessionId: string): Promise<boolean> {
    const participant = await this.prisma.examAttempt.findFirst({
      where: {
        studentId,
        examSessionId,
        status: ExamAttemptStatus.DISCONNECTED
      }
    });
    return !!participant;
  }

  async updateByStudentIdAndExamSessionId(
    studentId: string,
    examSessionId: string,
    data: Prisma.ExamAttemptUpdateInput
  ): Promise<ExamAttempt | null> {
    return await this.prisma.examAttempt.update({
      where: {
        studentId_examSessionId: {
          studentId,
          examSessionId
        }
      },
      data
    });
  }

  async updateStatusByStudentIdAndExamSessionId(
    studentId: string,
    examSessionId: string,
    status: ExamAttemptStatus | string
  ): Promise<ExamAttempt | null> {
    return await this.updateByStudentIdAndExamSessionId(studentId, examSessionId, {
      status: status as ExamAttemptStatus
    });
  }

  async findManyByExamSessionId(examSessionId: string, query: ExamAttemptBySessionSearchDto) {
    const { skip, limit } = query;
    const whereSql = this.buildWhereSqlBySession(examSessionId, query);

    const rows = await this.prisma.$queryRaw<ExamAttemptRow[]>`
      SELECT
        ea.exam_attempt_id AS "examAttemptId",
        ea.student_id AS "studentId",
        ea.exam_session_id AS "examSessionId",
        ea.exam_id AS "examId",
        ea.status::text AS "status",
        ea.warning_count AS "warningCount",
        ea.ip AS "ip",
        ea.start_time AS "startTime",
        ea.end_time AS "endTime",
        ea.fraud_level::text AS "fraudLevel",
        ea.last_resumed_at AS "lastResumedAt",
        ea.consumed_time AS "consumedTime",
        er.candidate_number AS "candidateNumber",
        s.student_code AS "studentCode",
        COALESCE(er.full_name, p.full_name) AS "fullName"
      FROM exam_attempts ea
      JOIN students s ON s.student_id = ea.student_id
      JOIN accounts a ON a.account_id = s.account_id
      LEFT JOIN profiles p ON p.account_id = a.account_id
      LEFT JOIN exam_registrations er
        ON er.student_code = s.student_code
       AND er.exam_session_id = ea.exam_session_id
      WHERE ${whereSql}
      ORDER BY ea.start_time DESC
      LIMIT ${limit} OFFSET ${skip}
    `;

    return rows;
  }

  async countByExamSessionIdWithFilters(examSessionId: string, query: ExamAttemptBySessionSearchDto) {
    return this.prisma.examAttempt.count({
      where: this.buildWhereInputBySession(examSessionId, query)
    });
  }

  async findByIdWithStudent(examAttemptId: string) {
    return this.prisma.examAttempt.findUnique({
      where: { examAttemptId },
      select: {
        examAttemptId: true,
        studentId: true,
        examSessionId: true,
        warningCount: true,
        examId: true,
        status: true,
        student: {
          select: { studentCode: true }
        }
      }
    });
  }
}
