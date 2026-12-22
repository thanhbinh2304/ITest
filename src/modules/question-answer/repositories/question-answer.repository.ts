import { Injectable } from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
import { PrismaService } from 'modules/prisma/prisma.service';

export type QuestionAnswerWithQuestion = Prisma.QuestionAnswerGetPayload<{
  include: {
    question: {
      select: {
        questionId: true;
        group: {
          select: {
            groupId: true;
            groupIndex: true;
            instruction: true;
            part: {
              select: {
                partIndex: true;
              };
            };
          };
        };
      };
    };
  };
}>;

@Injectable()
export class QuestionAnswerRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findAnswersByExamId(examId: string): Promise<QuestionAnswerWithQuestion[]> {
    return this.prisma.questionAnswer.findMany({
      where: { examId },
      include: {
        question: {
          select: {
            questionId: true,
            group: {
              select: {
                groupId: true,
                groupIndex: true,
                instruction: true,
                part: {
                  select: {
                    partIndex: true
                  }
                }
              }
            }
          }
        }
      },
      orderBy: {
        question: {
          questionNumber: 'asc'
        }
      }
    });
  }

  async findAnswersByExamIds(examIds: string[]): Promise<QuestionAnswerWithQuestion[]> {
    if (examIds.length === 0) return [];

    return this.prisma.questionAnswer.findMany({
      where: { examId: { in: examIds } },
      include: {
        question: {
          select: {
            questionId: true,
            group: {
              select: {
                groupId: true,
                groupIndex: true,
                instruction: true,
                part: {
                  select: {
                    partIndex: true
                  }
                }
              }
            }
          }
        }
      },
      orderBy: {
        question: {
          questionNumber: 'asc'
        }
      }
    });
  }
}
