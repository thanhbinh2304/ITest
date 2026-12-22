import { Injectable } from '@nestjs/common';
import { PrismaService } from 'modules/prisma/prisma.service';

@Injectable()
export class PartRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findManyByExamId(examId: string) {
    return await this.prisma.part.findMany({
      where: { examId },
      include: {
        questionGroup: true
      }
    });
  }

  async findManyByExamIds(examIds: string[]) {
    return await this.prisma.part.findMany({
      where: { examId: { in: examIds } },
      include: {
        questionGroup: true
      }
    });
  }

  async findPartIdsByExamId(examId: string) {
    const parts = await this.prisma.part.findMany({
      where: { examId },
      select: { partId: true }
    });
    return parts.map((p) => p.partId);
  }

  async findPartIdsByExamIds(examIds: string[]) {
    const parts = await this.prisma.part.findMany({
      where: { examId: { in: examIds } },
      select: { partId: true, examId: true }
    });
    return parts;
  }
}
