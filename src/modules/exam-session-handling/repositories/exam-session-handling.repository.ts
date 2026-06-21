import { Injectable } from '@nestjs/common';
import { PrismaService } from 'modules/prisma/prisma.service';
import { ExamSessionHandling, Prisma } from 'generated/prisma/client';

import { ExamSessionHandlingSearchDto } from '../dtos';

export type ExamSessionHandlingWithInfo = Prisma.ExamSessionHandlingGetPayload<{
  include: {
    student: {
      select: {
        studentCode: true;
      };
    };
    examSession: {
      select: {
        examSessionCode: true;
      };
    };
    creator: {
      select: {
        accountId: true;
        profile: {
          select: {
            fullName: true;
          };
        };
      };
    };
  };
}>;

@Injectable()
export class ExamSessionHandlingRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: Prisma.ExamSessionHandlingUncheckedCreateInput): Promise<ExamSessionHandling> {
    return await this.prisma.examSessionHandling.create({ data });
  }

  private buildWhere(query: ExamSessionHandlingSearchDto): Prisma.ExamSessionHandlingWhereInput {
    const { examSessionId, studentCode, type } = query;

    return {
      ...(examSessionId && { examSessionId }),
      ...(type && { type }),
      ...(studentCode && {
        student: {
          studentCode: {
            contains: studentCode,
            mode: 'insensitive'
          }
        }
      })
    };
  }

  async findManyWithSearch(query: ExamSessionHandlingSearchDto): Promise<ExamSessionHandlingWithInfo[]> {
    const { skip, limit, sortOrder } = query;

    return await this.prisma.examSessionHandling.findMany({
      where: this.buildWhere(query),
      skip,
      take: limit,
      orderBy: {
        createdAt: sortOrder
      },
      include: {
        student: {
          select: {
            studentCode: true
          }
        },
        examSession: {
          select: {
            examSessionCode: true
          }
        },
        creator: {
          select: {
            accountId: true,
            profile: {
              select: {
                fullName: true
              }
            }
          }
        }
      }
    });
  }

  async countWithSearch(query: ExamSessionHandlingSearchDto): Promise<number> {
    return await this.prisma.examSessionHandling.count({
      where: this.buildWhere(query)
    });
  }

  async findAll(): Promise<ExamSessionHandling[]> {
    return await this.prisma.examSessionHandling.findMany({
      orderBy: {
        createdAt: 'desc'
      }
    });
  }
}
