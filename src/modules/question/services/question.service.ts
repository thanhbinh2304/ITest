import { Injectable } from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
import { PartService } from 'modules/part/services/part.service';

import { QuestionRepository } from '../repositories/question.repository';

export type QuestionIdentityByExam = {
  questionId: string;
  questionNumber: number;
};

@Injectable()
export class QuestionService {
  constructor(
    private readonly questionRepo: QuestionRepository,
    private readonly partService: PartService
  ) {}

  async findMany(where?: Prisma.QuestionWhereInput, select?: Prisma.QuestionSelect) {
    return this.questionRepo.findMany({ where, select });
  }

  // Lấy tất cả question theo examId (truy vấn qua QuestionGroup -> Part)
  async findManyByExamId(examId: string, select?: Prisma.QuestionSelect) {
    // Lấy tất cả partId theo examId
    const parts = await this.partService.findManyByExamId(examId);
    if (!parts.length) return [];
    // Lấy tất cả groupId theo partIds
    const groupIds: string[] = [];
    for (const part of parts) {
      if (Array.isArray(part.questionGroup)) {
        groupIds.push(...part.questionGroup.map((g) => g.groupId));
      }
    }
    if (!groupIds.length) return [];
    // Lấy tất cả question theo groupIds
    return await this.findMany({ groupId: { in: groupIds } }, select);
  }

  // Lấy identities theo examIds (truy vấn qua QuestionGroup -> Part)
  async getQuestionIdentitiesByExamIds(examIds: string[]) {
    if (!Array.isArray(examIds) || examIds.length === 0) {
      return new Map<string, QuestionIdentityByExam[]>();
    }

    const uniqueExamIds = [...new Set(examIds.filter((id) => typeof id === 'string' && id.length > 0))];
    if (uniqueExamIds.length === 0) {
      return new Map<string, QuestionIdentityByExam[]>();
    }

    // Lấy tất cả part theo examIds qua PartService
    const parts = await this.partService.findManyByExamIds(uniqueExamIds);
    // Map partId -> examId
    const partIdToExamId = new Map<string, string>();
    for (const part of parts) {
      partIdToExamId.set(part.partId, part.examId);
    }
    // Lấy tất cả groupId theo partIds
    const groupIdToExamId = new Map<string, string>();
    const groupIds: string[] = [];
    for (const part of parts) {
      if (Array.isArray(part.questionGroup)) {
        for (const group of part.questionGroup) {
          groupIds.push(group.groupId);
          groupIdToExamId.set(group.groupId, part.examId);
        }
      }
    }
    if (!groupIds.length) return new Map<string, QuestionIdentityByExam[]>();

    // Lấy tất cả question theo groupIds
    const questions = await this.findMany(
      { groupId: { in: groupIds } },
      { questionId: true, questionNumber: true, groupId: true }
    );

    // Gom theo examId
    const questionsByExamId = new Map<string, QuestionIdentityByExam[]>();
    for (const question of questions) {
      if (!question.groupId) continue;
      const examId = groupIdToExamId.get(question.groupId);
      if (!examId) continue;
      const items = questionsByExamId.get(examId) ?? [];
      items.push({
        questionId: question.questionId,
        questionNumber: question.questionNumber
      });
      questionsByExamId.set(examId, items);
    }

    return questionsByExamId;
  }
}
