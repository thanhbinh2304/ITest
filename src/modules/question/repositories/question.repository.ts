import { Injectable } from '@nestjs/common';
import { Prisma, Question } from 'generated/prisma/client';
import { PrismaService } from 'modules/prisma/prisma.service';

@Injectable()
export class QuestionRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findMany(args?: Prisma.QuestionFindManyArgs): Promise<Question[]> {
    return await this.prisma.question.findMany(args);
  }
}
