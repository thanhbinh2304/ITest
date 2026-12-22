import { Injectable } from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';

import { StudentAnswerRepository } from '../repositories/student-answer.repository';

@Injectable()
export class StudentAnswerService {
  constructor(private readonly studentAnswerRepo: StudentAnswerRepository) {}

  async createMany(data: Prisma.StudentAnswerCreateManyInput[], skipDuplicates = true) {
    return await this.studentAnswerRepo.createMany(data, skipDuplicates);
  }

  async getStudentEssayAnswersForGrading(resultId: string) {
    return await this.studentAnswerRepo.getStudentEssayAnswersForGrading(resultId);
  }
}
