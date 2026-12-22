import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { SAFE_MESSAGES } from 'common/constants';
import { AppConfig } from 'common/constants';
import { IAccountRequest } from 'shared/interfaces';
import { GradingStatus, ResultGradingRole, ResultStatus } from 'generated/prisma/enums';
import { Prisma } from 'generated/prisma/client';
import { PrismaService } from 'modules/prisma/prisma.service';
import { paginate } from 'shared/helpers';

import { ResultGradingRepository } from '../repositories/result-grading.repository';
import {
  AssignGradersDto,
  EssayScoreDetailItemDto,
  GradeEssayDto,
  ReassignGraderDto,
  ResultGradingSearchDto,
  StartGradingDto
} from '../dtos';

@Injectable()
export class ResultGradingService {
  constructor(
    private readonly resultGradingRepo: ResultGradingRepository,
    private readonly prisma: PrismaService
  ) {}

  async findAll(query: ResultGradingSearchDto) {
    const { data, total } = await this.resultGradingRepo.findManyWithCount(query);
    return paginate(data, total, query);
  }

  async assignGraders(dto: AssignGradersDto) {
    const { examSessionCode, role } = dto;
    const uniqueTeacherIds = Array.from(new Set(dto.teacherIds));

    if (uniqueTeacherIds.length === 0) {
      throw new BadRequestException('Danh sách giáo viên không được để trống');
    }

    const examSession = await this.resultGradingRepo.findExamSessionByCode(examSessionCode);
    if (!examSession) {
      throw new NotFoundException(SAFE_MESSAGES.EXAM_SESSION_NOT_FOUND);
    }

    const results = await this.resultGradingRepo.findResultIdsByExamSessionCode(examSessionCode);
    if (results.length === 0) {
      throw new NotFoundException(SAFE_MESSAGES.EXAM_SESSION_HAS_NO_RESULTS);
    }

    const resultIds = results.map((item) => item.resultId);

    const existedTeachers = await this.resultGradingRepo.findTeachersByIds(uniqueTeacherIds);
    if (existedTeachers.length !== uniqueTeacherIds.length) {
      throw new BadRequestException(SAFE_MESSAGES.TEACHER_NOT_FOUND);
    }

    const existedAssignments = await this.resultGradingRepo.findByResultIdsAndTeacherIdsAndRole(
      resultIds,
      uniqueTeacherIds,
      role
    );

    if (existedAssignments.length > 0) {
      throw new BadRequestException(SAFE_MESSAGES.RESULT_GRADING_ALREADY_ASSIGNED);
    }

    const payload: Prisma.ResultGradingCreateManyInput[] = resultIds.flatMap((resultId) =>
      uniqueTeacherIds.map((teacherId) => ({
        resultId,
        teacherId,
        role
      }))
    );

    const created = await this.resultGradingRepo.createMany(payload);

    return {
      count: created.count,
      examSessionCode,
      role,
      teacherIds: uniqueTeacherIds,
      resultIds
    };
  }

  async reassignGrader(dto: ReassignGraderDto) {
    const { examSessionCode, oldTeacherId, newTeacherId, role } = dto;

    if (oldTeacherId === newTeacherId) {
      throw new BadRequestException(SAFE_MESSAGES.RESULT_GRADING_SAME_TEACHER);
    }

    const examSession = await this.resultGradingRepo.findExamSessionByCode(examSessionCode);
    if (!examSession) {
      throw new NotFoundException(SAFE_MESSAGES.EXAM_SESSION_NOT_FOUND);
    }

    const results = await this.resultGradingRepo.findResultIdsByExamSessionCode(examSessionCode);
    if (results.length === 0) {
      throw new NotFoundException(SAFE_MESSAGES.EXAM_SESSION_HAS_NO_RESULTS);
    }

    const resultIds = results.map((item) => item.resultId);

    const existedTeachers = await this.resultGradingRepo.findTeachersByIds([oldTeacherId, newTeacherId]);
    if (existedTeachers.length !== 2) {
      throw new BadRequestException(SAFE_MESSAGES.TEACHER_NOT_FOUND);
    }

    const sourceAssignments = await this.resultGradingRepo.findByResultIdsAndTeacherIdsAndRole(
      resultIds,
      [oldTeacherId],
      role
    );

    if (sourceAssignments.length === 0) {
      throw new NotFoundException(SAFE_MESSAGES.RESULT_GRADING_SOURCE_NOT_FOUND);
    }

    const targetAssignments = await this.resultGradingRepo.findByResultIdsAndTeacherIdsAndRole(
      resultIds,
      [newTeacherId],
      role
    );

    if (targetAssignments.length > 0) {
      throw new BadRequestException(SAFE_MESSAGES.RESULT_GRADING_TARGET_ALREADY_ASSIGNED);
    }

    const updated = await this.resultGradingRepo.reassignTeacherByResultIdsAndRole(
      resultIds,
      oldTeacherId,
      newTeacherId,
      role
    );

    return {
      count: updated.count,
      examSessionCode,
      role,
      oldTeacherId,
      newTeacherId,
      resultIds
    };
  }

  async findByTeacherId(teacherId: string, query: ResultGradingSearchDto) {
    const { data, total } = await this.resultGradingRepo.findByTeacherId(teacherId, query);
    return paginate(data, total, query);
  }

  async getPublishedScoresByExamSessionCode(examSessionCode: string, account: IAccountRequest) {
    const { roleName, numberCode: teacherId } = account;
    const isTeacher = roleName === AppConfig.ROLE.TEACHER;
    const isAdmin = roleName === AppConfig.ROLE.ADMIN;

    if (!isTeacher && !isAdmin) {
      throw new BadRequestException(SAFE_MESSAGES.ACCESS_DENIED);
    }

    if (isTeacher && !teacherId) {
      throw new BadRequestException(SAFE_MESSAGES.TEACHER_CODE_NOT_FOUND_IN_SESSION);
    }

    const examSession = await this.resultGradingRepo.findExamSessionByCode(examSessionCode);
    if (!examSession) {
      throw new NotFoundException(SAFE_MESSAGES.EXAM_SESSION_NOT_FOUND);
    }

    if (isTeacher) {
      const canAccess = await this.resultGradingRepo.isTeacherTeachingExamSessionCourse(examSessionCode, teacherId!);
      if (!canAccess) {
        throw new BadRequestException(SAFE_MESSAGES.ACCESS_DENIED);
      }
    }

    const data = await this.resultGradingRepo.findPublishedScoresByExamSessionCode(
      examSessionCode,
      isTeacher ? teacherId : undefined
    );

    return data.map((item) => ({
      resultId: item.resultId,
      examSessionId: item.examAttempt.examSession?.examSessionId ?? null,
      examSessionCode: item.examAttempt.examSession?.examSessionCode ?? null,
      courseId: item.examAttempt.examSession?.examSet.course?.courseId ?? null,
      courseName: item.examAttempt.examSession?.examSet.course?.name ?? null,
      studentId: item.examAttempt.studentId,
      studentCode: item.examAttempt.student?.studentCode ?? null,
      fullName: item.examAttempt.student?.account?.profile?.fullName ?? null,
      totalScore: this.extractTotalScore(item.scoreDetail),
      scoreDetail: item.scoreDetail ?? null,
      status: item.status
    }));
  }

  async startGrading(dto: StartGradingDto, account: IAccountRequest) {
    const teacherId = account.numberCode;

    if (!teacherId) {
      throw new BadRequestException(SAFE_MESSAGES.TEACHER_CODE_NOT_FOUND_IN_SESSION);
    }

    const grading = await this.resultGradingRepo.findByIdAndTeacherId(dto.resultGradingId, teacherId);
    if (!grading) {
      throw new NotFoundException(SAFE_MESSAGES.NOT_FOUND);
    }

    if (grading.status === GradingStatus.GRADING || grading.status === GradingStatus.COMPLETED) {
      return {
        resultGradingId: grading.resultGradingId,
        status: grading.status,
        updated: false
      };
    }

    await this.resultGradingRepo.updateStatusByIdAndTeacherId(dto.resultGradingId, teacherId, GradingStatus.GRADING);

    return {
      resultGradingId: grading.resultGradingId,
      status: GradingStatus.GRADING,
      updated: true
    };
  }

  async gradeEssay(dto: GradeEssayDto, account: IAccountRequest) {
    const teacherId = account.numberCode;

    if (!teacherId) {
      throw new BadRequestException(SAFE_MESSAGES.TEACHER_CODE_NOT_FOUND_IN_SESSION);
    }

    const grading = await this.resultGradingRepo.findByIdAndTeacherId(dto.resultGradingId, teacherId);
    if (!grading) {
      throw new NotFoundException(SAFE_MESSAGES.NOT_FOUND);
    }

    this.validateScoreDetail(dto.scoreDetail, dto.totalScore);
    const normalizedScoreDetail = this.toJsonScoreDetail(dto.scoreDetail);

    const now = new Date();

    return this.prisma.$transaction(async (tx) => {
      const updatedResultGrading = await tx.resultGrading.update({
        where: {
          resultGradingId: dto.resultGradingId
        },
        data: {
          status: GradingStatus.COMPLETED,
          scoreDetail: normalizedScoreDetail,
          totalScore: dto.totalScore,
          comment: dto.comment,
          gradedAt: now
        },
        select: {
          resultGradingId: true,
          resultId: true,
          role: true,
          status: true,
          totalScore: true,
          comment: true,
          gradedAt: true
        }
      });

      let updatedResult: { resultId: string; status: ResultStatus; scoreDetail: unknown } | null = null;

      if (grading.role !== ResultGradingRole.REVIEWER) {
        // Giữ phần chấm tự động (trắc nghiệm) và cộng điểm tự luận vào tổng, không ghi đè mất điểm trắc nghiệm
        const current = await tx.result.findUnique({
          where: { resultId: grading.resultId },
          select: { scoreDetail: true }
        });
        const auto = (
          current?.scoreDetail && typeof current.scoreDetail === 'object' && !Array.isArray(current.scoreDetail)
            ? current.scoreDetail
            : {}
        ) as Record<string, unknown>;
        const objectiveScore = Number(auto.objectiveScore ?? auto.totalScore ?? 0) || 0;
        const resultScoreDetail: Prisma.InputJsonValue = {
          ...(auto as Prisma.JsonObject),
          objectiveScore,
          essayScore: dto.totalScore,
          totalScore: Number((objectiveScore + dto.totalScore).toFixed(2)),
          correctCount: (auto.correctCount ?? auto.totalCorrect ?? 0) as number,
          essayScores: normalizedScoreDetail,
          reviewerComment: dto.comment ?? null,
          publishedAt: now.toISOString()
        };

        updatedResult = await tx.result.update({
          where: {
            resultId: grading.resultId
          },
          data: {
            status: ResultStatus.PUBLISHED,
            scoreDetail: resultScoreDetail
          },
          select: {
            resultId: true,
            status: true,
            scoreDetail: true
          }
        });
      }

      return {
        resultGrading: updatedResultGrading,
        result: updatedResult
      };
    });
  }

  private validateScoreDetail(scoreDetail: EssayScoreDetailItemDto[], totalScore: number) {
    const uniqueQuestionIds = new Set(scoreDetail.map((item) => item.questionId));
    if (uniqueQuestionIds.size !== scoreDetail.length) {
      throw new BadRequestException('scoreDetail không hợp lệ: trùng questionId');
    }

    const calculatedTotal = scoreDetail.reduce((sum, item) => sum + item.score, 0);
    const roundedCalculated = Number(calculatedTotal.toFixed(2));
    const roundedInputTotal = Number(totalScore.toFixed(2));

    if (roundedCalculated !== roundedInputTotal) {
      throw new BadRequestException('totalScore không khớp với tổng điểm trong scoreDetail');
    }
  }

  private toJsonScoreDetail(scoreDetail: EssayScoreDetailItemDto[]): Prisma.InputJsonValue {
    return scoreDetail.map((item) => ({
      questionId: item.questionId,
      score: item.score,
      comment: item.comment ?? null
    })) as Prisma.InputJsonValue;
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
