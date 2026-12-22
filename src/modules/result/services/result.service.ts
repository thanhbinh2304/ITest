import { Injectable, NotFoundException } from '@nestjs/common';
import { StudentAnswerService } from 'modules/student-answer/services/student-answer.service';
import { paginate } from 'shared/helpers';
import { ResultStatus } from 'generated/prisma/enums';

import { ResultSearchDto } from '../dtos';
import { ResultRepository } from '../repositories/result.repository';

@Injectable()
export class ResultService {
  constructor(
    private readonly studentAnswerService: StudentAnswerService,
    private readonly resultRepo: ResultRepository
  ) {}

  async getStudentEssayAnswersForGrading(resultId: string) {
    return await this.studentAnswerService.getStudentEssayAnswersForGrading(resultId);
  }

  async getResultsByStudentId(studentId: string) {
    const results = await this.resultRepo.findManyByStudentId(studentId);

    return results.map((result) => ({
      date: result.examAttempt.examSession?.date ?? null,
      resultId: result.resultId,
      examSessionId: result.examAttempt.examSession?.examSessionId ?? null,
      examSessionCode: result.examAttempt.examSession?.examSessionCode ?? null,
      studentId: result.examAttempt.studentId,
      studentCode: result.examAttempt.student?.studentCode ?? null,
      fullName: result.examAttempt.student?.account?.profile?.fullName ?? null,
      // Kết quả chưa công bố không lộ điểm cho sinh viên
      scoreDetail: result.status === ResultStatus.PUBLISHED ? (result.scoreDetail ?? null) : null,
      status: result.status
    }));
  }

  async searchResults(query: ResultSearchDto) {
    const [raw, total] = await Promise.all([
      this.resultRepo.findManyBySearch(query),
      this.resultRepo.countBySearch(query)
    ]);

    const data = raw.map((result) => ({
      resultId: result.resultId,
      examSessionId: result.examAttempt.examSession?.examSessionId ?? null,
      examSessionCode: result.examAttempt.examSession?.examSessionCode ?? null,
      studentId: result.examAttempt.studentId,
      studentCode: result.examAttempt.student?.studentCode ?? null,
      fullName: result.examAttempt.student?.account?.profile?.fullName ?? null,
      totalScore: this.extractTotalScore(result.scoreDetail),
      status: result.status
    }));

    return paginate(data, total, query);
  }

  async getResultById(resultId: string) {
    const result = await this.resultRepo.findOneById(resultId);

    if (!result) {
      throw new NotFoundException('Không tìm thấy kết quả ');
    }

    return {
      resultId: result.resultId,
      examSessionId: result.examAttempt.examSession?.examSessionId ?? null,
      examSessionCode: result.examAttempt.examSession?.examSessionCode ?? null,
      studentId: result.examAttempt.studentId,
      studentCode: result.examAttempt.student?.studentCode ?? null,
      fullName: result.examAttempt.student?.account?.profile?.fullName ?? null,
      scoreDetail: result.scoreDetail ?? null,
      status: result.status
    };
  }

  private extractTotalScore(scoreDetail: unknown): number | null {
    if (!scoreDetail || typeof scoreDetail !== 'object' || Array.isArray(scoreDetail)) {
      return null;
    }

    const totalScore = (scoreDetail as { totalScore?: unknown }).totalScore;

    if (typeof totalScore === 'number' && Number.isFinite(totalScore)) {
      return totalScore;
    }

    if (typeof totalScore === 'string') {
      const parsed = Number(totalScore);
      return Number.isFinite(parsed) ? parsed : null;
    }

    return null;
  }
}
