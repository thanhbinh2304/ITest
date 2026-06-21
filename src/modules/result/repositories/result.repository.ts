import { Injectable } from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
import { PrismaService } from 'modules/prisma/prisma.service';

import { ResultSearchDto } from '../dtos';

@Injectable()
export class ResultRepository {
  constructor(private readonly prisma: PrismaService) {}

  private buildSearchWhere(query: ResultSearchDto): Prisma.ResultWhereInput {
    const { studentCode, examSessionId, minTotalScore, maxTotalScore } = query;

    const examAttemptWhere: Prisma.ExamAttemptWhereInput = {
      ...(examSessionId && { examSessionId }),
      ...(studentCode && {
        student: {
          studentCode: {
            contains: studentCode,
            mode: 'insensitive'
          }
        }
      })
    };

    const scoreFilter =
      minTotalScore !== undefined || maxTotalScore !== undefined
        ? ({
            path: ['totalScore'],
            ...(minTotalScore !== undefined && { gte: minTotalScore }),
            ...(maxTotalScore !== undefined && { lte: maxTotalScore })
          } as Prisma.JsonFilter)
        : undefined;

    return {
      ...(scoreFilter && { scoreDetail: scoreFilter }),
      ...(Object.keys(examAttemptWhere).length > 0 && { examAttempt: examAttemptWhere })
    };
  }

  async findManyByStudentId(studentId: string) {
    return this.prisma.result.findMany({
      where: {
        examAttempt: {
          studentId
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
                date: true,
                examSessionId: true,
                examSessionCode: true
              }
            }
          }
        }
      },
      orderBy: {
        examAttempt: {
          startTime: 'desc'
        }
      }
    });
  }

  async findManyBySearch(query: ResultSearchDto) {
    const { skip, limit, sortOrder } = query;

    return this.prisma.result.findMany({
      where: this.buildSearchWhere(query),
      skip,
      take: limit,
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
                examSessionCode: true
              }
            }
          }
        }
      },
      orderBy: [{ resultId: 'desc' }]
    });
  }

  async countBySearch(query: ResultSearchDto): Promise<number> {
    return this.prisma.result.count({
      where: this.buildSearchWhere(query)
    });
  }

  async findOneById(resultId: string) {
    return this.prisma.result.findUnique({
      where: { resultId },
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
                examSessionCode: true
              }
            }
          }
        }
      }
    });
  }
}
