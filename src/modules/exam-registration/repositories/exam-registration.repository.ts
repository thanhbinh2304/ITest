import { Injectable } from '@nestjs/common';
import { ExamRegistration, Prisma } from 'generated/prisma/client';
import { ExamAttemptStatus, ExamRegistrationStatusType, ExamSessionStatus } from 'generated/prisma/enums';
import { PrismaService } from 'modules/prisma/prisma.service';
import { SortOrder } from 'common/enums';

import { CreateExamRegistrationDto } from '../dtos';
import { ExamRegistrationSearchDto } from '../dtos/exam-registration-search.dto';

@Injectable()
export class ExamRegistrationRepository {
  constructor(private readonly prisma: PrismaService) {}

  private toDateTime(dateOfBirth?: string | null): Date | null {
    return dateOfBirth ? new Date(dateOfBirth) : null;
  }

  async createMany(examSessionId: string, data: CreateExamRegistrationDto[]): Promise<Prisma.BatchPayload> {
    return await this.prisma.examRegistration.createMany({
      data: data.map((item) => ({
        fullName: item.fullName,
        dateOfBirth: this.toDateTime(item.dateOfBirth),
        studentCode: item.studentCode,
        candidateNumber: item.candidateNumber,
        examSessionId
      }))
    });
  }

  async findByStudentCodeAndExamSessionId(
    examSessionId: string,
    studentCode: string
  ): Promise<(ExamRegistration & { examAttempt: { status: ExamAttemptStatus } | null }) | null> {
    const registration = await this.prisma.examRegistration.findUnique({
      where: {
        studentCode_examSessionId: {
          studentCode,
          examSessionId
        }
      }
    });
    if (!registration) return null;
    // Kèm lượt làm bài (nếu có) để nghiệp vụ biết thí sinh đã bắt đầu thi hay chưa
    const examAttempt = await this.prisma.examAttempt.findFirst({
      where: { examSessionId, student: { studentCode } },
      select: { status: true }
    });
    return { ...registration, examAttempt };
  }

  async findManyByExamSessionIdAndStudentCodes(
    examSessionId: string,
    studentCodes: string[]
  ): Promise<Array<Pick<ExamRegistration, 'studentCode'>>> {
    if (studentCodes.length === 0) return [];

    return await this.prisma.examRegistration.findMany({
      where: {
        examSessionId,
        studentCode: {
          in: studentCodes
        }
      },
      select: {
        studentCode: true
      }
    });
  }

  async existsInProgressExamSessionByStudentCode(examSessionId: string, studentCode: string): Promise<boolean> {
    const count = await this.prisma.examRegistration.count({
      where: {
        examSessionId,
        studentCode,
        examSession: {
          status: ExamSessionStatus.IN_PROGRESS
        }
      }
    });

    return count > 0;
  }

  async findInProgressExamSessionByStudentCode(
    examSessionId: string,
    studentCode: string
  ): Promise<ExamRegistration | null> {
    return await this.prisma.examRegistration.findFirst({
      where: {
        examSessionId,
        studentCode,
        examSession: {
          status: ExamSessionStatus.IN_PROGRESS
        }
      }
    });
  }

  async findRegisteredInExamSessionByStudentCode(examSessionId: string, studentCode: string) {
    return await this.prisma.examRegistration.findFirst({
      where: {
        studentCode,
        status: ExamRegistrationStatusType.REGISTERED,
        examSession: {
          examSessionId
        }
      },
      select: {
        examRegistrationId: true
      }
    });
  }

  async updateByStudentCodeAndExamSessionId(
    examSessionId: string,
    studentCode: string,
    data: Prisma.ExamRegistrationUpdateInput
  ): Promise<ExamRegistration | null> {
    return await this.prisma.examRegistration.update({
      where: {
        studentCode_examSessionId: {
          studentCode,
          examSessionId
        }
      },
      data
    });
  }

  async updateByExamSessionId(
    examSessionId: string,
    data: Prisma.ExamRegistrationUpdateInput,
    status?: ExamRegistrationStatusType
  ): Promise<Prisma.BatchPayload> {
    return await this.prisma.examRegistration.updateMany({
      where: { examSessionId, ...(status && { status }) },
      data
    });
  }

  async countByExamSessionId(examSessionId: string): Promise<number> {
    return await this.prisma.examRegistration.count({
      where: { examSessionId }
    });
  }

  private buildSearchWhere(examSessionId: string, query: ExamRegistrationSearchDto): Prisma.ExamRegistrationWhereInput {
    const { search, status } = query;

    return {
      examSessionId,
      ...(search && {
        OR: [
          { candidateNumber: { contains: search, mode: 'insensitive' } },
          { studentCode: { contains: search } },
          { fullName: { contains: search, mode: 'insensitive' } }
        ]
      }),
      ...(status && { status })
    };
  }

  async findManyWithSearch(
    examSessionId: string,
    query: ExamRegistrationSearchDto
  ): Promise<
    Array<{
      registrationId: string;
      candidateNumber: string;
      studentCode: string;
      fullName: string;
      status: string;
      isAccessGranted: boolean;
      studentId: string;
    }>
  > {
    const { skip, limit } = query;
    let { sortOrder } = query;
    // Validate sortOrder (enum)
    sortOrder = sortOrder === 'desc' ? SortOrder.DESC : SortOrder.ASC;

    const { search, status } = query;
    // Cùng điều kiện lọc với countWithSearch để danh sách và tổng số khớp nhau
    const result = await this.prisma.$queryRaw`
      SELECT 
        er.exam_registration_id AS "registrationId",
        er.candidate_number AS "candidateNumber",
        er.student_code AS "studentCode",
        er.full_name AS "fullName",
        er.status AS "status",
        er.is_access_granted AS "isAccessGranted",
        s.student_id AS "studentId"
      FROM exam_registrations er
      JOIN students s ON er.student_code = s.student_code
      WHERE er.exam_session_id = ${examSessionId}
      ${status ? Prisma.sql`AND er.status::text = ${status}` : Prisma.empty}
      ${
        search
          ? Prisma.sql`AND (
              er.candidate_number ILIKE ${'%' + search + '%'}
              OR er.student_code ILIKE ${'%' + search + '%'}
              OR er.full_name ILIKE ${'%' + search + '%'}
            )`
          : Prisma.empty
      }
      ORDER BY er.full_name ${Prisma.raw(sortOrder)}
      LIMIT ${limit} OFFSET ${skip}
    `;

    return result as Array<{
      registrationId: string;
      candidateNumber: string;
      studentCode: string;
      fullName: string;
      status: string;
      isAccessGranted: boolean;
      studentId: string;
    }>;
  }

  async countWithSearch(examSessionId: string, query: ExamRegistrationSearchDto) {
    const { search, status } = query;

    // Dùng $queryRaw để đồng bộ với findManyWithSearch — cùng JOIN students
    const result = await this.prisma.$queryRaw<[{ count: bigint }]>`
    SELECT COUNT(*) as count
    FROM exam_registrations er
    INNER JOIN students s ON er.student_code = s.student_code
    WHERE er.exam_session_id = ${examSessionId}
    ${status ? Prisma.sql`AND er.status::text = ${status}` : Prisma.empty}
    ${
      search
        ? Prisma.sql`AND (
            er.candidate_number ILIKE ${'%' + search + '%'}
            OR er.student_code ILIKE ${'%' + search + '%'}
            OR er.full_name ILIKE ${'%' + search + '%'}
          )`
        : Prisma.empty
    }
  `;

    // PostgreSQL trả về bigint — convert sang number
    return Number(result[0].count);
  }

  async findFullNameByStudentCodeAndSessionId(studentCode: string, examSessionId: string): Promise<string | null> {
    const registration = await this.prisma.examRegistration.findUnique({
      where: {
        studentCode_examSessionId: {
          studentCode,
          examSessionId
        }
      },
      select: { fullName: true }
    });

    return registration?.fullName ?? null;
  }
}
