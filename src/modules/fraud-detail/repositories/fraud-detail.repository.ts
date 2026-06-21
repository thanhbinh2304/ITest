import { Injectable } from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
import { PrismaService } from 'modules/prisma/prisma.service';

import { FraudDetailSearchDto } from '../dtos';

export type FraudDetailWithStudent = Prisma.FraudDetailGetPayload<{
  include: {
    examAttempt: {
      select: {
        examAttemptId: true;
        examSessionId: true;
        examSession: {
          select: {
            examSessionCode: true;
          };
        };
        student: {
          select: {
            studentCode: true;
            account: {
              select: {
                profile: {
                  select: {
                    fullName: true;
                  };
                };
              };
            };
          };
        };
      };
    };
  };
}>;

@Injectable()
export class FraudDetailRepository {
  constructor(private readonly prisma: PrismaService) {}

  private buildWhere(query: FraudDetailSearchDto): Prisma.FraudDetailWhereInput {
    const { examSessionId, studentCode } = query;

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

    return {
      ...(Object.keys(examAttemptWhere).length > 0 && { examAttempt: examAttemptWhere })
    };
  }

  async create(data: Prisma.FraudDetailUncheckedCreateInput) {
    return await this.prisma.fraudDetail.create({ data });
  }

  async findByIdWithStudent(fraudDetailId: string): Promise<FraudDetailWithStudent | null> {
    return await this.prisma.fraudDetail.findUnique({
      where: { fraudDetailId },
      include: {
        examAttempt: {
          select: {
            examAttemptId: true,
            examSessionId: true,
            examSession: {
              select: {
                examSessionCode: true
              }
            },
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
            }
          }
        }
      }
    });
  }

  async findManyWithSearch(query: FraudDetailSearchDto): Promise<FraudDetailWithStudent[]> {
    const { skip, limit, sortOrder } = query;

    return await this.prisma.fraudDetail.findMany({
      where: this.buildWhere(query),
      skip,
      take: limit,
      orderBy: {
        occurredAt: sortOrder
      },
      include: {
        examAttempt: {
          select: {
            examAttemptId: true,
            examSessionId: true,
            examSession: {
              select: {
                examSessionCode: true
              }
            },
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
            }
          }
        }
      }
    });
  }

  async countWithSearch(query: FraudDetailSearchDto): Promise<number> {
    return await this.prisma.fraudDetail.count({
      where: this.buildWhere(query)
    });
  }
}
