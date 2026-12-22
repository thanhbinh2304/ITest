import { Injectable } from '@nestjs/common';

import { QuestionAnswerRepository } from '../repositories/question-answer.repository';

@Injectable()
export class QuestionAnswerService {
  constructor(private readonly questionAnswerRepo: QuestionAnswerRepository) {}

  async getAnswersByExamId(examId: string) {
    return await this.questionAnswerRepo.findAnswersByExamId(examId);
  }

  async getAnswersByExamIds(examIds: string[]) {
    return await this.questionAnswerRepo.findAnswersByExamIds(examIds);
  }
}
