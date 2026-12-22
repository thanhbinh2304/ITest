import { Injectable } from '@nestjs/common';
import { PrismaService } from 'modules/prisma/prisma.service';
import { ExamSet, Prisma } from 'generated/prisma/client';

import { CreateExamSetDto, UpdateExamSetDto } from '../dtos';
import { ExamSetSearchDto } from '../dtos/exam-set-search.dto';

const EXAM_SET_WITH_COURSE_SELECT = {
  examSetId: true,
  name: true,
  createdBy: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
  course: {
    select: {
      courseId: true,
      name: true
    }
  }
} satisfies Prisma.ExamSetSelect;

type ExamSetWithCourse = Prisma.ExamSetGetPayload<{
  select: typeof EXAM_SET_WITH_COURSE_SELECT;
}>;

@Injectable()
export class ExamSetRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: CreateExamSetDto, createdBy: string): Promise<ExamSet> {
    return await this.prisma.examSet.create({ data: { ...data, createdBy } });
  }

  async update(examSetId: string, data: UpdateExamSetDto): Promise<ExamSet> {
    // Only allow updatable fields coming from the DTO (currently just name)
    return await this.prisma.examSet.update({
      where: { examSetId },
      data
    });
  }

  async softDelete(examSetId: string): Promise<ExamSet> {
    return this.prisma.examSet.update({
      where: { examSetId },
      data: { deletedAt: new Date() }
    });
  }

  async findById(examSetId: string): Promise<ExamSet | null> {
    return await this.prisma.examSet.findUnique({ where: { examSetId } });
  }

  async findAll(): Promise<ExamSetWithCourse[]> {
    return await this.prisma.examSet.findMany({
      orderBy: { createdAt: 'desc' },
      select: EXAM_SET_WITH_COURSE_SELECT
    });
  }

  async findByIds(examSetIds: string[]): Promise<ExamSet[]> {
    if (!examSetIds || examSetIds.length === 0) return [];

    return await this.prisma.examSet.findMany({
      where: {
        examSetId: { in: examSetIds }
      }
    });
  }

  private buildWhere(query: ExamSetSearchDto): Prisma.ExamSetWhereInput {
    const { search } = query;

    return {
      deletedAt: null, // bộ đề đã xóa mềm không hiện trong danh sách
      ...(search && {
        OR: [{ name: { contains: search, mode: 'insensitive' } }]
      })
    };
  }

  async findMany(query: ExamSetSearchDto): Promise<ExamSetWithCourse[]> {
    const { skip, limit, sortBy, sortOrder } = query;
    const where = this.buildWhere(query);

    return this.prisma.examSet.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      select: EXAM_SET_WITH_COURSE_SELECT
    });
  }

  async count(query: ExamSetSearchDto) {
    return this.prisma.examSet.count({
      where: this.buildWhere(query)
    });
  }
}
