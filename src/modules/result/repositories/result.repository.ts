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
    const where = this.buildSearchWhere(query);

    // Sắp xếp theo tổng điểm (trong JSON), điểm trống xếp cuối, cùng điểm thì theo resultId.
    // ponytail: sắp xếp trong bộ nhớ trên tập (resultId, điểm) đã lọc; chuyển sang SQL nếu bảng kết quả rất lớn.
    const keys = await this.prisma.result.findMany({ where, select: { resultId: true, scoreDetail: true } });
    const score = (detail: unknown) => {
      const value = detail && typeof detail === 'object' ? (detail as { totalScore?: unknown }).totalScore : undefined;
      return typeof value === 'number' && Number.isFinite(value) ? value : null;
    };
    const direction = String(sortOrder).toLowerCase() === 'asc' ? 1 : -1;
    const pageIds = keys
      .map((item) => ({ id: item.resultId, s: score(item.scoreDetail) }))
      .sort((a, b) => {
        if (a.s === null || b.s === null) return a.s === b.s ? a.id.localeCompare(b.id) : a.s === null ? 1 : -1;
        return (a.s - b.s) * direction || a.id.localeCompare(b.id);
      })
      .slice(skip, skip + limit)
      .map((item) => item.id);

    const rows = await this.prisma.result.findMany({
      where: { resultId: { in: pageIds } },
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
    return pageIds.map((id) => rows.find((row) => row.resultId === id)!).filter(Boolean);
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
