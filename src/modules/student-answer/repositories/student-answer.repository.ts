import { Injectable } from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
import { QuestionType } from 'generated/prisma/enums';
import { PrismaService } from 'modules/prisma/prisma.service';

export type StudentEssayAnswerForGrading = {
  questionType: QuestionType;
  questionId: string;
  content: string;
  answerText: string | null;
  fileUrls: string[];
};

export type StudentEssayAnswersForGradingResult = {
  resultGradingId: string | null;
  fullName: string | null;
  studentCode: string | null;
  currentScore: number | null;
  answers: StudentEssayAnswerForGrading[];
};

@Injectable()
export class StudentAnswerRepository {
  constructor(private readonly prisma: PrismaService) {}

  async createMany(data: Prisma.StudentAnswerCreateManyInput[], skipDuplicates = true): Promise<Prisma.BatchPayload> {
    return await this.prisma.studentAnswer.createMany({
      data,
      skipDuplicates
    });
  }

  async getStudentEssayAnswersForGrading(resultId: string): Promise<StudentEssayAnswersForGradingResult> {
    const answers = await this.prisma.studentAnswer.findMany({
      where: {
        examAttempt: {
          result: { resultId }
        },
        question: {
          questionType: QuestionType.ESSAY
        }
      },
      select: {
        answerText: true,
        fileUrls: true,
        question: {
          select: {
            questionId: true,
            content: true,
            questionType: true,
            questionNumber: true,
            // ✅ group thay vì partId trực tiếp
            group: {
              select: {
                groupId: true,
                part: {
                  select: {
                    partId: true,
                    partIndex: true
                  }
                }
              }
            }
          }
        },
        examAttempt: {
          select: {
            student: {
              select: {
                studentCode: true
              }
            },
            examSessionId: true,
            result: {
              select: {
                scoreDetail: true,
                resultGradings: {
                  select: { resultGradingId: true },
                  orderBy: { gradedAt: 'desc' },
                  take: 1
                }
              }
            }
          }
        }
      },
      // ✅ orderBy theo group → part → partIndex
      orderBy: [{ question: { group: { part: { partIndex: 'asc' } } } }, { question: { questionNumber: 'asc' } }]
    });

    if (answers.length === 0) {
      return { resultGradingId: null, currentScore: null, fullName: null, studentCode: null, answers: [] };
    }

    const { examSessionId, student, result } = answers[0].examAttempt;
    const studentCode = student.studentCode;

    const registration = await this.prisma.examRegistration.findUnique({
      where: {
        studentCode_examSessionId: {
          studentCode,
          examSessionId
        }
      },
      select: { fullName: true }
    });

    const currentScore = this.extractCurrentScore(result?.scoreDetail ?? null);
    const resultGradingId = result?.resultGradings?.[0]?.resultGradingId ?? null;

    return {
      resultGradingId,
      currentScore,
      fullName: registration?.fullName ?? null,
      studentCode,
      answers: answers.map((item) => ({
        questionType: item.question.questionType,
        questionId: item.question.questionId,
        // ✅ lấy partId từ group.part
        partId: item.question.group?.part?.partId ?? null,
        content: item.question.content,
        answerText: item.answerText,
        fileUrls: item.fileUrls
      }))
    };
  }

  private extractCurrentScore(scoreDetail: Prisma.JsonValue | null): number {
    if (!scoreDetail || typeof scoreDetail !== 'object' || Array.isArray(scoreDetail)) {
      return 0;
    }

    const totalScore = (scoreDetail as Record<string, unknown>).totalScore;
    const numericScore = Number(totalScore);

    if (!Number.isFinite(numericScore)) {
      return 0;
    }

    return numericScore;
  }
}
