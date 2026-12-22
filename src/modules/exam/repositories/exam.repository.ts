import { Injectable } from '@nestjs/common';
import { PrismaService } from 'modules/prisma/prisma.service';
import { Exam, Prisma } from 'generated/prisma/client';
import { ExamStatus } from 'generated/prisma/enums';

import { ExamSearchDto } from '../dtos';

@Injectable()
export class ExamRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: Prisma.ExamCreateInput): Promise<Exam> {
    return await this.prisma.exam.create({ data });
  }

  async updateById(examId: string, data: Prisma.ExamUpdateInput): Promise<Exam> {
    return await this.prisma.exam.update({
      where: { examId },
      data
    });
  }

  async findById(examId: string): Promise<Exam | null> {
    return await this.prisma.exam.findUnique({
      where: { examId, deletedAt: null }
    });
  }

  async hasEssayByExamId(examId: string): Promise<boolean> {
    const exam = await this.prisma.exam.findUnique({
      where: { examId, deletedAt: null },
      select: { hasEssay: true }
    });

    return Boolean(exam?.hasEssay);
  }

  async findDetailById(examId: string) {
    return await this.prisma.exam.findUnique({
      where: { examId, deletedAt: null },
      select: {
        examId: true,
        title: true,
        examSetId: true,
        examCodes: true,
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
    });
  }

  async findByExamSetId(
    examSetId: string
  ): Promise<Omit<Exam, 'createdAt' | 'updatedAt' | 'deletedAt' | 'createdBy' | 'examCodes'>[]> {
    return await this.prisma.exam.findMany({
      where: {
        examSetId,
        status: ExamStatus.ACCEPTED // chỉ đề đã duyệt mới được đưa vào ca thi
      },
      select: {
        status: true,
        examId: true,
        title: true,
        objectKey: true,
        examSetId: true,
        hasEssay: true
      }
    });
  }

  async findByExamSetIds(
    examSetIds: string[]
  ): Promise<Omit<Exam, 'createdAt' | 'updatedAt' | 'deletedAt' | 'createdBy' | 'examCodes'>[]> {
    if (!examSetIds || examSetIds.length === 0) {
      return [];
    }

    return await this.prisma.exam.findMany({
      where: {
        examSetId: {
          in: examSetIds
        },
        status: ExamStatus.ACCEPTED // chỉ đề đã duyệt mới được đưa vào ca thi
      },
      select: {
        status: true,
        examId: true,
        title: true,
        objectKey: true,
        examSetId: true,
        hasEssay: true
      }
    });
  }

  private buildWhere(examSetId: string, query: ExamSearchDto): Prisma.ExamWhereInput {
    const { search, status } = query;

    return {
      examSetId,
      deletedAt: null,
      ...(status && { status }),
      ...(search && {
        OR: [{ title: { contains: search, mode: 'insensitive' } }]
      })
    };
  }

  async findManyByExamSetId(examSetId: string, query: ExamSearchDto) {
    const { skip, limit, sortBy, sortOrder } = query;
    const where = this.buildWhere(examSetId, query);

    return this.prisma.exam.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      select: {
        examId: true,
        title: true,
        objectKey: true,
        examSetId: true,
        status: true
      }
    });
  }

  async countByExamSetId(examSetId: string, query: ExamSearchDto) {
    return this.prisma.exam.count({
      where: this.buildWhere(examSetId, query)
    });
  }

  async findAllObjectKeys() {
    return this.prisma.exam.findMany({ select: { objectKey: true } });
  }
}
