import { WrapperType } from 'common/types/wrapper.type';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  forwardRef,
  Inject,
  Injectable,
  InternalServerErrorException,
  OnModuleDestroy,
  OnModuleInit,
  NotFoundException
} from '@nestjs/common';
import { ExamAttemptStatus, FraudLevel, FraudType, ResultStatus } from 'generated/prisma/enums';
import { ExamRegistrationStatusType, Prisma } from 'generated/prisma/client';
import pLimit from 'p-limit';
import { getCacheExamDraftKey, getPresenceKey } from 'shared/utils';
import { RedisService } from 'modules/redis/redis.service';
import { ExamRegistrationService } from 'modules/exam-registration/services/exam-registration.service';
import { StudentAnswerService } from 'modules/student-answer/services/student-answer.service';
import { QuestionAnswerService } from 'modules/question-answer/services/question-answer.service';
import { PrismaService } from 'modules/prisma/prisma.service';
import { REDIS_TTL, SAFE_MESSAGES } from 'common/constants';
import { ExamSessionSseService } from 'modules/exam-session/services/exam-session-sse.service';
import { QuestionAnswerWithQuestion } from 'modules/question-answer/repositories/question-answer.repository';
import { CustomLogger } from 'logger/logger.service';
import { StudentAnswerNormalizer } from 'modules/student-answer/utils/student-answer-normalizer';
import { ExamSessionStatus as PrismaExamSessionStatus } from 'generated/prisma/client';
import { Request } from 'express';
import requestIp from 'request-ip';
import Redis from 'ioredis';
import { paginate } from 'shared/helpers';
import { ExamService } from 'modules/exam/services/exam.service';
import { ProfileService } from 'modules/profile/services/profile.service';
import { FaceVerificationService } from 'modules/face-verification/services/face-verification.service';
import { ExamSessionService } from 'modules/exam-session/services/exam-session.service';
import { ExamSessionRepository } from 'modules/exam-session/repositories/exam-session.repository';
import { FraudDetailService } from 'modules/fraud-detail/services/fraud-detail.service';
import { CreateFraudDetailDto } from 'modules/fraud-detail/dtos';
import { FaceVerificationProducer } from 'modules/queue/producers';
import { ExamDraftService } from 'modules/exam-draft/services/exam-draft.service';

import { VerifyFacePeriodicallyDto } from '../dtos/verify-face-periodically.dto';
import { ExamAttemptRepository } from '../repositories/exam-attempt.repository';
import {
  CreateExamAttemptDto,
  EnableRetakePermissionDto,
  ExamAttemptBySessionSearchDto,
  ForceSubmitSelectedDto,
  SaveStudentAnswerDto
} from '../dtos';
import { FinalizeExamAttemptSubmissionInput, ForceSubmitCandidate } from '../types';

// ponytail: ân hạn cố định 60 giây cho độ trễ mạng; đưa vào cấu hình nếu nghiệp vụ chốt chính sách nộp muộn
const SUBMIT_GRACE_SECONDS = 60;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const MAX_FILE_SIZE_BYTES = 50 * 1024;
@Injectable()
export class ExamAttemptService implements OnModuleInit, OnModuleDestroy {
  private redisSubscriber: Redis | null = null;

  constructor(
    private readonly examAttemptRepo: ExamAttemptRepository,
    @Inject(forwardRef(() => ExamSessionService)) private readonly examSessionService: WrapperType<ExamSessionService>,
    @Inject(forwardRef(() => ExamService))
    private readonly examService: WrapperType<ExamService>,
    private readonly profileService: ProfileService,
    private readonly faceVerificationService: FaceVerificationService,
    private readonly fraudDetailService: FraudDetailService,
    private readonly logger: CustomLogger,
    @Inject(forwardRef(() => ExamRegistrationService))
    private readonly examRegistrationservice: WrapperType<ExamRegistrationService>,
    private readonly redisService: RedisService,
    private readonly studentAnswerService: StudentAnswerService,
    private readonly questionAnswerService: QuestionAnswerService,
    private readonly faceVerificationQueue: FaceVerificationProducer,
    private readonly examDraftService: ExamDraftService,
    private readonly prisma: PrismaService,
    @Inject(forwardRef(() => ExamSessionSseService))
    private readonly examSessionSseService: WrapperType<ExamSessionSseService>
  ) {
    this.logger.setContext(ExamAttemptService.name);
  }

  async onModuleInit() {
    try {
      await this.redisService.enableExpiredEvents();
      this.redisSubscriber = this.redisService.createSubscriber();

      await this.redisSubscriber.subscribe('__keyevent@0__:expired');
      this.redisSubscriber.on('message', async (channel: string, expiredKey: string) => {
        if (channel !== '__keyevent@0__:expired') return;
        if (!expiredKey.startsWith('exam:presence:')) return;

        const attemptId = expiredKey.replace('exam:presence:', '');
        if (!attemptId) return;

        try {
          await this.handlePresenceExpired(attemptId);
        } catch (error) {
          this.logger.warn(`Handle expired presence failed for attempt ${attemptId}`, error);
        }
      });
    } catch (error) {
      this.logger.warn('Failed to initialize Redis expired-key listener', error);
    }
  }

  async onModuleDestroy() {
    if (!this.redisSubscriber) return;

    try {
      await this.redisSubscriber.unsubscribe('__keyevent@0__:expired');
      this.redisSubscriber.disconnect();
    } catch (error) {
      this.logger.warn('Failed to close Redis expired-key listener', error);
    } finally {
      this.redisSubscriber = null;
    }
  }

  async create(examAttemptDto: CreateExamAttemptDto) {
    return await this.examAttemptRepo.create(examAttemptDto);
  }

  async update(examAttemptId: string, data: Prisma.ExamAttemptUpdateInput) {
    return this.examAttemptRepo.update(examAttemptId, data);
  }

  async getStudentExamIdsByExamSessionId(examSessionId: string) {
    return await this.examAttemptRepo.findStudentExamIdsByExamSessionId(examSessionId);
  }

  async findManyByExamSessionId(
    examSessionId: string,
    query: ExamAttemptBySessionSearchDto,
    account?: { accountId: string; roleName: string }
  ) {
    if (account) await this.examSessionService.assertCanMonitor(examSessionId, account);
    const [data, total] = await Promise.all([
      this.examAttemptRepo.findManyByExamSessionId(examSessionId, query),
      this.examAttemptRepo.countByExamSessionIdWithFilters(examSessionId, query)
    ]);

    return paginate(data, total, query);
  }

  async findByStudentIdExamSessionIdAndStatus(examSessionId: string, studentId: string, status: ExamAttemptStatus) {
    return await this.examAttemptRepo.findByStudentIdExamSessionIdAndStatus(examSessionId, studentId, status);
  }

  async findByStudentIdAndExamSessionId(studentId: string, examSessionId: string) {
    return await this.examAttemptRepo.findByStudentIdAndExamSessionId(studentId, examSessionId);
  }

  async findSubmittableByExamSessionId(examSessionId: string) {
    return await this.examAttemptRepo.findSubmittableByExamSessionId(examSessionId);
  }

  async saveDraft(examSessionId: string, studentId: string, changes: Array<Record<string, unknown>>) {
    // 1) Chỉ cho phép lưu draft khi ca thi đang diễn ra.
    const examSession = await this.getInProgressExamSessionOrThrow(examSessionId);

    // Lượt đã kết thúc (nộp bài / bị đình chỉ / chuyển ca) không được lưu nháp nữa
    const attempt = await this.examAttemptRepo.findByStudentIdAndExamSessionId(studentId, examSessionId);
    if (
      attempt &&
      attempt.status !== ExamAttemptStatus.IN_PROGRESS &&
      attempt.status !== ExamAttemptStatus.DISCONNECTED
    ) {
      throw new BadRequestException(SAFE_MESSAGES.ACCESS_DENIED);
    }

    // 2) Tính TTL và chuẩn bị key hash draft theo ca thi + thí sinh.
    const ttlSeconds = this.calculateCacheTTL(examSession.date.toISOString(), examSession.duration);
    const draftKey = getCacheExamDraftKey(examSessionId, studentId);

    // 3) Chuyển delta từ client thành các field Redis hash (qid:*).
    const draftFields = this.buildDraftHashFields(changes);

    // Không có thay đổi hợp lệ thì bỏ qua để tránh ghi Redis thừa.
    if (Object.keys(draftFields).length === 0) {
      return;
    }

    // 4) HSET theo field để overwrite theo từng câu hỏi nếu key đã tồn tại.
    await this.examDraftService.saveDraft(examSessionId, studentId, changes, ttlSeconds);

    // 5) TTL áp dụng cho toàn bộ hash key draft.
    if (ttlSeconds > 0) {
      await this.redisService.expire(draftKey, ttlSeconds);
    }
  }

  async studentSubmitExam(examSessionId: string, studentId: string, userResults: Array<Record<string, unknown>>) {
    const examAttempt = await this.examAttemptRepo.findByStudentIdAndExamSessionIdWithSessionStatus(
      studentId,
      examSessionId
    );

    if (!examAttempt || examAttempt.status !== ExamAttemptStatus.IN_PROGRESS) {
      throw new NotFoundException(SAFE_MESSAGES.NOT_FOUND);
    }

    if (examAttempt.examSession.status !== PrismaExamSessionStatus.IN_PROGRESS) {
      throw new BadRequestException(SAFE_MESSAGES.ACCESS_DENIED);
    }

    // Quá thời gian làm bài (cộng thời gian ân hạn cho trễ mạng) thì từ chối nộp
    const usedSeconds =
      (examAttempt.consumedTime ?? 0) +
      Math.max(
        0,
        Math.floor((Date.now() - new Date(examAttempt.lastResumedAt ?? examAttempt.startTime).getTime()) / 1000)
      );
    if (usedSeconds > examAttempt.examSession.duration * 60 + SUBMIT_GRACE_SECONDS) {
      throw new BadRequestException('Đã hết thời gian làm bài, không thể nộp bài');
    }

    // Lấy đáp án chuẩn (questionAnswers) từ cache hoặc DB
    let questionAnswers: any[] = [];
    // Ưu tiên lấy từ cache nếu có, nếu không thì lấy từ DB
    const answersKey = `exam:${examAttempt.examId}:answers`;
    const cached = await this.redisService.get(answersKey);
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) questionAnswers = parsed;
      } catch (error) {
        this.logger.warn(`Cache read failed for ${answersKey}`, error);
      }
    }
    if (!questionAnswers.length) {
      // Cache miss hoặc cache không hợp lệ → fetch DB rồi nạp lại cache cho các lượt nộp sau
      questionAnswers = await this.questionAnswerService.getAnswersByExamId(examAttempt.examId);
      const ttlSeconds = this.calculateCacheTTL(
        examAttempt.examSession.date.toISOString(),
        examAttempt.examSession.duration
      );
      if (questionAnswers.length > 0 && ttlSeconds > 0) {
        await this.redisService.set(answersKey, questionAnswers, ttlSeconds);
      }
    }

    let score;
    try {
      score = await this.finalizeExamAttemptSubmission({
        examSessionId,
        studentId,
        examId: examAttempt.examId,
        examAttemptId: examAttempt.examAttemptId,
        answers: userResults,
        questionAnswers
      });
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      this.logger.error('Failed to finalize exam submission:', error);
      throw new InternalServerErrorException('Hệ thống lỗi khi nộp bài.');
    }

    this.examSessionSseService.notifyStudentSubmitted(examSessionId, {
      status: ExamAttemptStatus.COMPLETED,
      studentId,
      submitTime: new Date()
    });

    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    this.redisService.delete(getCacheExamDraftKey(examSessionId, studentId));

    return score;
  }

  async enableRetakePermission(dto: EnableRetakePermissionDto) {
    const { examSessionId, studentId, studentCode } = dto;

    const examSession = await this.getRetakeExamSessionOrThrow(examSessionId, studentId, studentCode);
    this.ensureRetakeExamSessionInProgress(examSession.status);
    this.ensureStudentRegisteredInRetakeExamSession(examSession, studentCode);

    const examAttempt = this.getRetakeExamAttemptOrThrow(examSession);
    const examIds = examSession.examSet.exams.map((exam) => exam.examId);

    if (examIds.length === 0) {
      throw new BadRequestException('Ca thi không có đề để cấp thi lại');
    }

    const newExamId = this.pickRetakeExamId(examIds, examAttempt.examId);

    const updatedAttempt = await this.prisma.$transaction(async (tx) => {
      await tx.result.deleteMany({
        where: {
          examAttemptId: examAttempt.examAttemptId
        }
      });

      await tx.studentAnswer.deleteMany({
        where: {
          examAttemptId: examAttempt.examAttemptId
        }
      });

      return await tx.examAttempt.update({
        where: {
          studentId_examSessionId: {
            studentId,
            examSessionId
          }
        },
        data: {
          examId: newExamId,
          status: ExamAttemptStatus.IN_PROGRESS,
          warningCount: 0,
          startTime: new Date(),
          endTime: null,
          fraudLevel: null
        }
      });
    });

    await this.redisService.delete(getCacheExamDraftKey(examSessionId, studentId));

    // Notify via SSE that retake permission has been granted
    this.examSessionSseService.notifyRetakePermissionGranted(examSessionId, {
      studentId,
      studentCode,
      examAttemptId: updatedAttempt.examAttemptId,
      examId: updatedAttempt.examId,
      status: updatedAttempt.status
    });

    return updatedAttempt;
  }

  async findNonCompletedByExamSessionId(examSessionId: string) {
    return await this.examAttemptRepo.findNonCompletedByExamSessionId(examSessionId);
  }

  async isStudentEscaped(studentId: string, examSessionId: string) {
    return await this.examAttemptRepo.isStudentEscaped(studentId, examSessionId);
  }

  async updateStatusByStudentIdAndExamSessionId(
    studentId: string,
    examSessionId: string,
    status: ExamAttemptStatus | string
  ) {
    return await this.examAttemptRepo.updateStatusByStudentIdAndExamSessionId(studentId, examSessionId, status);
  }

  async updateByStudentIdAndExamSessionId(
    studentId: string,
    examSessionId: string,
    data: Prisma.ExamAttemptUpdateInput
  ) {
    return await this.examAttemptRepo.updateByStudentIdAndExamSessionId(studentId, examSessionId, data);
  }

  async reportFraud(examAttemptId: string, fraudType: FraudType, occurredAt?: Date) {
    const examAttempt = await this.getInProgressExamAttemptWithStudentOrThrow(examAttemptId);
    const { examSessionId } = examAttempt;

    const result = await this.prisma.$transaction(async (tx) => {
      // Khóa dòng lượt làm bài TRƯỚC khi ghi vi phạm (ghi fraud_details giữ khóa khóa ngoại trên dòng cha,
      // khóa sau sẽ gây deadlock) và đọc lại warning_count để các vi phạm đồng thời không ghi đè nhau
      const locked = await tx.$queryRaw<Array<{ warning_count: number }>>`
        SELECT warning_count FROM exam_attempts WHERE exam_attempt_id = ${examAttemptId} FOR UPDATE
      `;

      const fraudDetail = await tx.fraudDetail.create({
        data: {
          examAttemptId,
          fraudType,
          occurredAt
        }
      });

      const nextWarningCount = (locked?.[0]?.warning_count ?? examAttempt.warningCount) + 1;
      const updateData: any = {
        warningCount: nextWarningCount,
        fraudLevel: this.resolveFraudLevel(nextWarningCount)
      };
      if (fraudType === FraudType.NETWORK_DISRUPTION) {
        updateData.status = ExamAttemptStatus.DISCONNECTED;
      }

      const updatedExamAttempt = await tx.examAttempt.update({
        where: {
          examAttemptId
        },
        data: updateData
      });

      return {
        fraudDetail,
        examAttempt: updatedExamAttempt
      };
    });

    try {
      this.examSessionSseService.notifyViolation(examSessionId, {
        studentId: examAttempt.studentId,
        studentCode: examAttempt.student.studentCode,
        violationType: fraudType,
        details: {
          warningCount: result.examAttempt.warningCount,
          fraudLevel: result.examAttempt.fraudLevel,
          fraudDetailId: result.fraudDetail.fraudDetailId,
          occurredAt: result.fraudDetail.occurredAt
        }
      });
    } catch (error) {
      this.logger.warn(`SSE notify failed for fraud event of student ${examAttempt.studentId}`, error);
    }

    return result;
  }

  private resolveFraudLevel(warningCount: number): FraudLevel | null {
    if (warningCount >= 5) return FraudLevel.HIGH;
    if (warningCount >= 3) return FraudLevel.MEDIUM;
    if (warningCount >= 2) return FraudLevel.LOW;
    return null;
  }

  async manualSaveStudentAnswers(examSessionId: string, studentAnswerDto: SaveStudentAnswerDto) {
    const { studentCode, studentId } = studentAnswerDto;

    // Kiểm tra xem thí sinh có trong danh sách thi ko
    const studentExamRegistration = await this.examRegistrationservice.findInProgressExamSessionByStudentCode(
      examSessionId,
      studentCode
    );
    if (!studentExamRegistration) {
      throw new NotFoundException('Thí sinh không có trong danh sách thi');
    }

    // Lấy ra bản nháp bài làm của thí sinh từ Redis
    const cacheExamDraft = getCacheExamDraftKey(examSessionId, studentId);
    const draftAnswers = await this.examDraftService.getDraftAnswersByKey(cacheExamDraft);

    if (!Array.isArray(draftAnswers) || draftAnswers.length === 0) {
      return { count: 0 };
    }

    // Lấy thông tin lượt thi
    const examAttempt = await this.findByStudentIdAndExamSessionId(studentId, examSessionId);
    if (!examAttempt) {
      throw new NotFoundException('Không tìm thấy lượt thi của thí sinh');
    }

    // Sử dụng StudentAnswerNormalizer để chuẩn hóa dữ liệu
    const normalizer = new StudentAnswerNormalizer();
    const normalizedAnswers = normalizer.normalizeAnswers(draftAnswers, examAttempt.examAttemptId);

    if (normalizedAnswers.length === 0) {
      return { count: 0 };
    }

    // Lưu vào database với skipDuplicates
    return await this.studentAnswerService.createMany(normalizedAnswers, true);
  }

  async setPauseState(examSessionId: string, studentId: string, isPaused: boolean) {
    const attempt = await this.examAttemptRepo.findByStudentIdAndExamSessionId(studentId, examSessionId);

    if (!attempt) {
      throw new NotFoundException(SAFE_MESSAGES.NOT_FOUND);
    }

    if (isPaused) {
      if (attempt.status !== ExamAttemptStatus.IN_PROGRESS && attempt.status !== ExamAttemptStatus.DISCONNECTED) {
        throw new BadRequestException(SAFE_MESSAGES.ACCESS_DENIED);
      }

      return this.pauseExamAttempt(examSessionId, studentId, attempt);
    } else {
      const pauseStatus = 'PAUSE' as unknown as ExamAttemptStatus;
      if (attempt.status !== pauseStatus && attempt.status !== ExamAttemptStatus.DISCONNECTED) {
        throw new BadRequestException(SAFE_MESSAGES.ACCESS_DENIED);
      }

      return this.resumeExamAttempt(examSessionId, studentId, attempt);
    }
  }

  async pauseExamAttempt(
    examSessionId: string,
    studentId: string,
    attempt: NonNullable<Awaited<ReturnType<ExamAttemptRepository['findByStudentIdAndExamSessionId']>>>
  ) {
    const now = new Date();
    const lastResumedAt = attempt.lastResumedAt ?? attempt.startTime;
    const consumedDeltaSeconds = Math.max(0, Math.floor((now.getTime() - new Date(lastResumedAt).getTime()) / 1000));
    const nextConsumedTime = (attempt.consumedTime ?? 0) + consumedDeltaSeconds;
    const pauseStatus = 'PAUSE' as unknown as ExamAttemptStatus;

    const updatedAttempt = await this.examAttemptRepo.updateByStudentIdAndExamSessionId(studentId, examSessionId, {
      status: pauseStatus,
      consumedTime: nextConsumedTime
    });

    this.examSessionSseService.notifyAttemptPaused(examSessionId, {
      status: 'PAUSE',
      updatedAttempts: [
        {
          studentId,
          consumedTime: nextConsumedTime
        }
      ]
    });

    return updatedAttempt;
  }

  async resumeExamAttempt(
    examSessionId: string,
    studentId: string,
    attempt: NonNullable<Awaited<ReturnType<ExamAttemptRepository['findByStudentIdAndExamSessionId']>>>
  ) {
    const now = new Date();
    const updatedAttempt = await this.examAttemptRepo.updateByStudentIdAndExamSessionId(studentId, examSessionId, {
      status: ExamAttemptStatus.IN_PROGRESS,
      lastResumedAt: now
    });

    this.examSessionSseService.notifyAttemptResumed(examSessionId, {
      status: 'IN_PROGRESS',
      updatedAttempts: [
        {
          studentId,
          consumedTime: attempt.consumedTime ?? 0,
          lastResumedAt: now
        }
      ]
    });

    return updatedAttempt;
  }

  // Thu bài
  async forceSubmitExamAttempts(examSessionId: string, students: ForceSubmitSelectedDto) {
    const { studentCodes, studentIds } = students;
    if (!studentCodes || studentCodes.length === 0) {
      throw new BadRequestException('Danh sách thí sinh cần thu bài không được để trống');
    }

    const uniqueStudentCodes = Array.from(new Set(studentCodes));
    const uniqueStudentIds = Array.from(new Set(studentIds));

    // Validate registrations bằng 1 query batch để tránh N+1 query theo từng studentId.
    const registrations = await this.examRegistrationservice.findManyByExamSessionIdAndStudentCodes(
      examSessionId,
      uniqueStudentCodes
    );
    const registeredStudentCodes = new Set(registrations.map((item) => item.studentCode));
    const invalidStudentCodes = uniqueStudentCodes.filter((studentCode) => !registeredStudentCodes.has(studentCode));

    if (invalidStudentCodes.length > 0) {
      throw new BadRequestException({ message: 'Có thí sinh không thuộc ca thi' });
    }

    // Validate attempt statuses
    const attempts = await this.examAttemptRepo.findByExamSessionIdAndStudentIds(examSessionId, uniqueStudentIds);

    const submittableStatuses = new Set<ExamAttemptStatus>([
      ExamAttemptStatus.IN_PROGRESS,
      ExamAttemptStatus.DISCONNECTED,
      ExamAttemptStatus.PAUSE
    ]);

    const nonSubmittableAttempts = attempts.filter((a) => !submittableStatuses.has(a.status)); // để check lỗi
    if (nonSubmittableAttempts.length > 0) {
      throw new BadRequestException({
        message: 'Có thí sinh không ở trạng thái có thể thu bài'
      });
    }
    const submittableAttempts = attempts.filter((a) => submittableStatuses.has(a.status)); // để submit

    // Xử lý thu bài
    return this.forceSubmitCandidates(examSessionId, submittableAttempts);
  }

  private calculateCacheTTL(examDateIso: string, durationMinutes: number): number {
    const now = new Date();
    const startTime = new Date(examDateIso);
    const endTime = new Date(startTime.getTime() + durationMinutes * 60 * 1000);
    const expireTime = new Date(endTime.getTime() + 2 * 60 * 60 * 1000);
    const ttlMs = expireTime.getTime() - now.getTime();
    return Math.floor(ttlMs / 1000);
  }

  private async getInProgressExamSessionOrThrow(examSessionId: string) {
    if (!examSessionId) throw new BadRequestException('Mã ca thi không được để trống');

    const examSession = await this.examSessionService.findById(examSessionId);
    if (!examSession || examSession.status !== PrismaExamSessionStatus.IN_PROGRESS) {
      throw new NotFoundException('Phiên thi không tồn tại');
    }

    return examSession;
  }

  private async getRetakeExamSessionOrThrow(examSessionId: string, studentId: string, studentCode: string) {
    const examSession = await this.examSessionService.findDetailWithStudent(examSessionId, studentId, studentCode);

    if (!examSession) {
      throw new NotFoundException(SAFE_MESSAGES.NOT_FOUND);
    }

    return examSession;
  }

  private ensureRetakeExamSessionInProgress(status: PrismaExamSessionStatus): void {
    if (status !== PrismaExamSessionStatus.IN_PROGRESS) {
      throw new BadRequestException(SAFE_MESSAGES.ACCESS_DENIED);
    }
  }

  private ensureStudentRegisteredInRetakeExamSession(
    examSession: NonNullable<Awaited<ReturnType<ExamSessionRepository['findDetailWithStudent']>>>,
    studentCode: string
  ): void {
    const studentExamRegistration = examSession.examRegistrations?.find(
      (registration) =>
        registration.studentCode === studentCode && registration.status === ExamRegistrationStatusType.REGISTERED
    );

    if (!studentExamRegistration) {
      throw new NotFoundException(SAFE_MESSAGES.NOT_FOUND);
    }
  }

  private getRetakeExamAttemptOrThrow(
    examSession: NonNullable<Awaited<ReturnType<ExamSessionRepository['findDetailWithStudent']>>>
  ) {
    const examAttempt = examSession.examAttempts?.[0];

    if (!examAttempt) {
      throw new NotFoundException(SAFE_MESSAGES.NOT_FOUND);
    }

    return examAttempt;
  }

  private pickRetakeExamId(examIds: string[], currentExamId: string): string {
    const candidates = examIds.filter((examId) => examId !== currentExamId);

    if (candidates.length === 0) {
      return currentExamId;
    }

    const randomIndex = Math.floor(Math.random() * candidates.length);
    return candidates[randomIndex];
  }

  /**
   * Hoàn tất 1 lượt nộp bài:
   * - Chuẩn hóa câu trả lời từ input.answers.
   * - Tính điểm theo đáp án chuẩn.
   * - Cố gắng lưu chi tiết câu trả lời (best-effort, lỗi không chặn việc nộp bài).
   * - Cập nhật trạng thái examAttempt + upsert result trong cùng transaction.
   * Lưu ý: Hàm này không tự đọc draft Redis; caller phải truyền answers đã chuẩn bị sẵn.
   */
  async finalizeExamAttemptSubmission(input: FinalizeExamAttemptSubmissionInput) {
    // Chuẩn hóa cau trả lời của thí sinh
    const normalizedAnswers = new StudentAnswerNormalizer().normalizeAnswers(input.answers, input.examAttemptId);

    // Tính điểm
    const score = await this.calculateScore(input.examId, input.answers, input.questionAnswers);

    const resultStatus = (await this.examService.hasEssayByExamId(input.examId))
      ? ResultStatus.NOT_GRADED
      : ResultStatus.PUBLISHED;

    // Bài làm, trạng thái lượt và kết quả cùng một transaction: lỗi ở bước nào cũng hoàn tác toàn bộ
    await this.prisma.$transaction(async (tx) => {
      const examAttemptData: Prisma.ExamAttemptUpdateInput = {
        status: ExamAttemptStatus.COMPLETED,
        endTime: new Date()
      };

      if (typeof input.consumedTime === 'number') {
        examAttemptData.consumedTime = input.consumedTime;
      }
      // Cập nhật trạng thái lần thi; chỉ lượt chưa kết thúc mới được chốt (chặn nộp trùng/đồng thời)
      const closed = await tx.examAttempt.updateMany({
        where: {
          examAttemptId: input.examAttemptId,
          status: { notIn: [ExamAttemptStatus.COMPLETED, ExamAttemptStatus.TRANSFERRED] }
        },
        data: examAttemptData as Prisma.ExamAttemptUpdateManyMutationInput
      });
      if (closed.count === 0) {
        throw new ConflictException('Bài thi đã được nộp');
      }

      if (normalizedAnswers.length > 0) {
        await tx.studentAnswer.createMany({ data: normalizedAnswers, skipDuplicates: true });
      }

      // Lưu kết quả
      await tx.result.upsert({
        where: {
          examAttemptId: input.examAttemptId
        },
        create: {
          examAttemptId: input.examAttemptId,
          scoreDetail: score,
          status: resultStatus
        },
        update: {
          scoreDetail: score,
          status: resultStatus
        }
      });
    });

    return score;
  }

  async calculateScore(
    examId: string,
    userResults: Array<Record<string, unknown>>,
    preloadedQuestionAnswers?: QuestionAnswerWithQuestion[]
  ): Promise<{
    totalScore: number;
    totalCorrect: number;
    totalQuestions: number;
    maxScore: number;
    percent: number;
    parts: Array<{
      partIndex: number;
      score: number;
      correct: number;
      totalQuestions: number;
    }>;
  }> {
    // Bước 1: Ưu tiên dùng preloaded nếu có
    let questionAnswers: QuestionAnswerWithQuestion[] = preloadedQuestionAnswers ?? [];

    // Bước 2: Chỉ fetch khi chưa có data
    if (questionAnswers.length === 0) {
      const answersKey = `exam:${examId}:answers`;
      const cached = await this.redisService.get(answersKey);

      if (cached) {
        const parsed = this.safeParseQuestionAnswers(cached);
        // ✅ Validate cache có đủ group → part không
        if (parsed && parsed.length > 0 && parsed[0].question?.group?.part) {
          questionAnswers = parsed;
        }
      }

      if (questionAnswers.length === 0) {
        questionAnswers = await this.questionAnswerService.getAnswersByExamId(examId);

        if (questionAnswers.length > 0) {
          await this.redisService.set(answersKey, questionAnswers);
        }
      }
    }

    // Bước 3: Không có đáp án → throw
    if (!questionAnswers || questionAnswers.length === 0) {
      throw new NotFoundException(SAFE_MESSAGES.NOT_FOUND);
    }

    // Bước 4: Chuẩn hóa đáp án người dùng
    const userAnswerMap = this.normalizeUserAnswers(userResults);

    // Bước 5: Tính maxScore
    const maxScore = questionAnswers
      .filter((qa) => qa.correctAnswer && qa.correctAnswer.length > 0)
      .reduce((sum, qa) => sum + Number(qa.points ?? 0), 0);

    let totalScore = 0;
    let totalCorrect = 0;
    let totalQuestions = 0;
    const partMap = new Map<
      number,
      {
        partIndex: number;
        score: number;
        correct: number;
        totalQuestions: number;
      }
    >();

    // Bước 6: Duyệt từng câu hỏi và tính điểm
    for (const qa of questionAnswers) {
      if (!qa.correctAnswer || qa.correctAnswer.length === 0) continue;

      // ✅ Path mới: question → group → part → partIndex
      const partIndex = qa.question?.group?.part?.partIndex ?? 1;
      const questionId = qa.question?.questionId;

      const userAnswer = typeof questionId === 'string' ? userAnswerMap.get(`qid:${questionId}`) : undefined;

      const isCorrect = userAnswer !== undefined && this.isCorrectAnswer(userAnswer, qa.correctAnswer as unknown);

      if (isCorrect) {
        totalCorrect += 1;
        totalScore += Number(qa.points ?? 0);
      }
      totalQuestions += 1;

      const partStats = partMap.get(partIndex) ?? {
        partIndex,
        score: 0,
        correct: 0,
        totalQuestions: 0
      };

      partStats.totalQuestions += 1;
      if (isCorrect) {
        partStats.correct += 1;
        partStats.score += Number(qa.points ?? 0);
      }
      partMap.set(partIndex, partStats);
    }

    const parts = Array.from(partMap.values()).sort((a, b) => a.partIndex - b.partIndex);
    const percent = maxScore > 0 ? Number(((totalScore / maxScore) * 100).toFixed(2)) : 0;

    return { totalScore, totalCorrect, totalQuestions, maxScore, percent, parts };
  }
  /**
   * Thu bài cho 1 thí sinh:
   * - Đọc draft answers từ Redis theo examSessionId + studentId.
   * - Tính lại consumedTime tại thời điểm thu bài.
   * - Gọi finalize để chấm điểm, lưu bài và cập nhật trạng thái lần thi.
   * - Xóa draft Redis sau khi hoàn tất để tránh submit lặp.
   */
  async closeOneAttempt(examSessionId: string, attempt: ForceSubmitCandidate) {
    const draftKey = getCacheExamDraftKey(examSessionId, attempt.studentId);
    const answers = await this.getDraftAnswers(draftKey);
    const consumedTime = this.calculateNextConsumedTime(attempt);

    await this.finalizeExamAttemptSubmission({
      examSessionId,
      studentId: attempt.studentId,
      examId: attempt.examId,
      examAttemptId: attempt.examAttemptId,
      answers,
      consumedTime
    });

    return this.examDraftService.deleteDraft(examSessionId, attempt.studentId);
  }

  private async forceSubmitCandidates(examSessionId: string, candidates: ForceSubmitCandidate[]) {
    // 1) Đọc draft từ Redis song song cho toàn bộ thí sinh để giảm tổng thời gian chờ.
    const candidatesWithAnswers = await Promise.all(
      candidates.map(async (candidate) => {
        const draftKey = getCacheExamDraftKey(examSessionId, candidate.studentId);
        return {
          ...candidate,
          answers: await this.getDraftAnswers(draftKey)
        };
      })
    );

    // 2) Pre-fetch đáp án chuẩn theo examId để tránh lặp Redis GET/JSON parse khi chấm từng thí sinh.
    const uniqueExamIds = [...new Set(candidatesWithAnswers.map((c) => c.examId))];
    const questionAnswers = await this.questionAnswerService.getAnswersByExamIds(uniqueExamIds);
    const questionAnswersByExamId = new Map<string, QuestionAnswerWithQuestion[]>();
    for (const item of questionAnswers) {
      const existing = questionAnswersByExamId.get(item.examId) ?? [];
      existing.push(item);
      questionAnswersByExamId.set(item.examId, existing);
    }

    // 3) Giới hạn concurrency để tránh quá tải DB khi finalize nhiều bài cùng lúc.
    const limit = pLimit(10); // Điều chỉnh theo capacity hệ thống

    const results = await Promise.all(
      candidatesWithAnswers.map((draft) =>
        limit(() => this.processSingleForceSubmit(examSessionId, draft, questionAnswersByExamId))
      )
    );

    // 4) Trả danh sách kết quả theo từng thí sinh đã thu bài.
    return results;
  }

  private async processSingleForceSubmit(
    examSessionId: string,
    draft: ForceSubmitCandidate & { answers: Array<Record<string, unknown>> },
    questionAnswersByExamId: Map<string, QuestionAnswerWithQuestion[]>
  ) {
    const consumedTime = this.calculateNextConsumedTime(draft);

    const score = await this.finalizeExamAttemptSubmission({
      examSessionId,
      studentId: draft.studentId,
      examId: draft.examId,
      examAttemptId: draft.examAttemptId,
      answers: draft.answers,
      questionAnswers: questionAnswersByExamId.get(draft.examId) ?? [],
      consumedTime
    });

    try {
      this.examSessionSseService.notifyTeacherCollected(examSessionId, {
        score,
        status: ExamAttemptStatus.COMPLETED,
        studentId: draft.studentId,
        submitTime: new Date()
      });
    } catch (error) {
      this.logger.warn(`SSE notify failed for student ${draft.studentId}`, error);
    }

    await this.redisService.delete(getCacheExamDraftKey(examSessionId, draft.studentId));

    return {
      studentId: draft.studentId,
      examId: draft.examId,
      score
    };
  }

  /**
   * Chuyển mảng `changes` từ client thành object field-value để ghi Redis Hash.
   * Mỗi phần tử hợp lệ sẽ map thành 1 field key `qid:<questionId>`.
   * Nếu trùng field trong cùng request, phần tử xuất hiện sau sẽ ghi đè phần trước.
   * Kết quả dùng trực tiếp cho `hmset(draftKey, draftFields)`.
   */
  private buildDraftHashFields(changes: Array<Record<string, unknown>>): Record<string, Record<string, unknown>> {
    const fields: Record<string, Record<string, unknown>> = {};

    for (const change of changes ?? []) {
      if (!change || typeof change !== 'object') continue;

      const key = this.resolveDraftFieldKey(change);
      if (!key) continue;

      // HSET cùng field sẽ overwrite để đảm bảo luôn giữ bản mới nhất theo question key.
      fields[key] = change;
    }

    return fields;
  }

  /**
   * Tạo field key chuẩn cho 1 bản ghi draft.
   * Chỉ nhận `questionId` (qid:...) để ổn định định danh giữa các phiên bản đề.
   * Trả về `null` nếu dữ liệu không đủ để định danh câu hỏi.
   */
  private resolveDraftFieldKey(change: Record<string, unknown>): string | null {
    const questionId = change.questionId;
    if (typeof questionId === 'string' && questionId.trim().length > 0) {
      return `qid:${questionId.trim()}`;
    }

    return null;
  }

  private async getDraftAnswers(draftKey: string): Promise<Array<Record<string, unknown>>> {
    // Ưu tiên đọc từ Redis Hash (cấu trúc draft mới).
    const hashData = await this.redisService.hgetall(draftKey);

    if (Object.keys(hashData).length > 0) {
      // Parse từng field của hash về object answer và loại bỏ bản ghi lỗi định dạng.
      const parsedAnswers = Object.values(hashData)
        .map((item) => this.safeParseDraftHashItem(item))
        .filter((item): item is Record<string, unknown> => item !== null);

      // Gộp dữ liệu trùng key (qid) và ưu tiên bản mới hơn theo updatedAtTs.
      return this.normalizeDraftAnswers(parsedAnswers);
    }

    return [];
  }

  /**
   * Gộp danh sách draft answers theo key câu hỏi (qid).
   * Nếu cùng 1 key xuất hiện nhiều lần thì giữ bản có `updatedAtTs` mới nhất.
   */
  private normalizeDraftAnswers(answers: Array<Record<string, unknown>>): Array<Record<string, unknown>> {
    // Key chuẩn: qid:<id> để đảm bảo mỗi câu chỉ giữ 1 bản cuối cùng.
    const merged = new Map<string, Record<string, unknown>>();

    for (const answer of answers) {
      const key = this.resolveDraftFieldKey(answer);
      if (!key) continue;

      const existing = merged.get(key);
      // Nếu trùng key, giữ bản có updatedAtTs lớn hơn.
      if (!existing || this.resolveDraftUpdatedAt(answer) >= this.resolveDraftUpdatedAt(existing)) {
        merged.set(key, answer);
      }
    }

    return Array.from(merged.values());
  }

  /**
   * Lấy timestamp cập nhật của 1 answer để phục vụ so sánh bản mới/cũ.
   * Trả về 0 nếu thiếu hoặc sai định dạng.
   */
  private resolveDraftUpdatedAt(answer: Record<string, unknown>): number {
    const updatedAt = Number(answer.updatedAtTs);
    return Number.isFinite(updatedAt) && updatedAt > 0 ? Math.floor(updatedAt) : 0;
  }

  /**
   * Parse 1 field value trong Redis Hash draft.
   * Trả `null` nếu JSON không hợp lệ hoặc không phải object.
   */
  private safeParseDraftHashItem(value: string): Record<string, unknown> | null {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  }

  /**
   * Parse cache đáp án chuẩn của đề thi từ Redis.
   * Trả `null` nếu dữ liệu không phải mảng hợp lệ.
   */
  private safeParseQuestionAnswers(value: string): QuestionAnswerWithQuestion[] | null {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? (parsed as QuestionAnswerWithQuestion[]) : null;
    } catch {
      return null;
    }
  }

  /**
   * Chuẩn hóa 1 đáp án đơn lẻ: trim + upper-case.
   */
  private normalizeAnswer(value: string): string {
    return value.trim().toUpperCase();
  }

  /**
   * Chuẩn hóa đáp án người dùng về mảng string đã loại trùng và sort.
   * Hỗ trợ input dạng: mảng, string đơn, hoặc string CSV (vd: "A,C").
   */
  private normalizeAnswerList(value: unknown): string[] {
    if (Array.isArray(value)) {
      return Array.from(
        new Set(value.map((item) => this.normalizeAnswer(String(item))).filter((item) => item.length > 0))
      ).sort();
    }

    if (value === undefined || value === null) return [];

    const normalized = this.normalizeAnswer(String(value));
    if (!normalized) return [];

    if (!normalized.includes(',')) return [normalized];

    return Array.from(
      new Set(
        normalized
          .split(',')
          .map((item) => item.trim())
          .filter((item) => item.length > 0)
      )
    ).sort();
  }

  private isCorrectAnswer(userAnswer: unknown, correctAnswer: unknown): boolean {
    const normalizedUserAnswers = this.normalizeAnswerList(userAnswer);
    const normalizedCorrectAnswers = this.normalizeAnswerList(correctAnswer);

    if (normalizedUserAnswers.length === 0 || normalizedCorrectAnswers.length === 0) {
      return false;
    }

    if (normalizedUserAnswers.length !== normalizedCorrectAnswers.length) {
      return false;
    }

    return normalizedUserAnswers.every((item, index) => item === normalizedCorrectAnswers[index]);
  }

  private normalizeUserAnswers(userResults: Array<Record<string, unknown>>): Map<string, string[]> {
    const map = new Map<string, string[]>();

    for (const item of userResults ?? []) {
      if (!item || typeof item !== 'object') continue;

      const answer = (item as Record<string, unknown>).answer;
      const normalizedAnswer = this.normalizeAnswerList(answer);

      const questionId = (item as Record<string, unknown>).questionId;
      if (typeof questionId === 'string' && questionId.trim().length > 0) {
        map.set(`qid:${questionId.trim()}`, normalizedAnswer);
      }
    }

    return map;
  }

  calculateNextConsumedTime(candidate: ForceSubmitCandidate): number {
    const currentConsumedTime = candidate.consumedTime ?? 0;
    if (candidate.status !== ExamAttemptStatus.IN_PROGRESS) {
      return currentConsumedTime;
    }

    const now = new Date();
    const baseline = candidate.lastResumedAt ?? candidate.startTime;
    const deltaSeconds = Math.max(0, Math.floor((now.getTime() - new Date(baseline).getTime()) / 1000));

    return currentConsumedTime + deltaSeconds;
  }
  async heartbeat(attemptId: string, req: Request) {
    const currentIp = requestIp.getClientIp(req);
    const presenceKey = getPresenceKey(attemptId);

    const presence = await this.redisService.get(presenceKey);

    if (!presence) {
      // Lần đầu kết nối hoặc kết nối lại sau khi presence hết hạn → tạo mới rồi xử lý khôi phục bên dưới
      await this.redisService.set(presenceKey, JSON.stringify({ ip: currentIp }), REDIS_TTL.EXAM_PRESENCE);
    } else {
      // ✅ Đã có rồi → chỉ reset TTL, không cần set lại value
      await this.redisService.expire(presenceKey, REDIS_TTL.EXAM_PRESENCE);

      // Xử lý IP thay đổi
      const { ip: originalIp } = JSON.parse(presence);
      if (originalIp !== currentIp) {
        try {
          // Ghi nhận IP mới để mỗi lần đổi IP chỉ sinh một vi phạm IP_CHANGED
          await this.redisService.set(presenceKey, JSON.stringify({ ip: currentIp }), REDIS_TTL.EXAM_PRESENCE);
          await this.handleIpChange(attemptId);
        } catch (error) {
          this.logger.warn(`Handle IP change failed for attempt ${attemptId}`, error);
        }
      }
    }

    // Xử lý DISCONNECTED → IN_PROGRESS
    const attempt = await this.examAttemptRepo.findById(attemptId);
    if (attempt?.status === ExamAttemptStatus.DISCONNECTED) {
      await this.examAttemptRepo.update(attemptId, {
        status: ExamAttemptStatus.IN_PROGRESS,
        lastResumedAt: new Date()
      });

      this.examSessionSseService.notifyAttemptResumed(attempt.examSessionId, {
        status: 'IN_PROGRESS',
        updatedAttempts: [
          {
            studentId: attempt.studentId,
            consumedTime: attempt.consumedTime ?? 0,
            lastResumedAt: new Date()
          }
        ]
      });
    }
  }

  private async handleIpChange(attemptId: string) {
    await this.reportFraud(attemptId, FraudType.IP_CHANGED);
  }

  private async handlePresenceExpired(attemptId: string) {
    const attempt = await this.examAttemptRepo.findById(attemptId);
    if (!attempt) return;

    if (attempt.status !== ExamAttemptStatus.IN_PROGRESS) return;

    // Cộng dồn thời gian đã làm tới lúc mất kết nối; heartbeat khôi phục sẽ đặt lại lastResumedAt
    const now = new Date();
    const baseline = attempt.lastResumedAt ?? attempt.startTime;
    const delta = Math.max(0, Math.floor((now.getTime() - new Date(baseline).getTime()) / 1000));
    await this.examAttemptRepo.update(attemptId, { consumedTime: (attempt.consumedTime ?? 0) + delta });

    await this.reportFraud(attemptId, FraudType.NETWORK_DISRUPTION, now);

    this.examSessionSseService.notifyAttemptDisconnected(attempt.examSessionId, {
      studentId: attempt.studentId,
      disconnectedAt: new Date(),
      previousStatus: attempt.status
    });
  }

  async verifyFacePeriodically(
    file: Express.Multer.File,
    user: { accountId: string; numberCode: string },
    dto: VerifyFacePeriodicallyDto
  ) {
    if (!file) {
      this.logger.warn(`Thiếu ảnh - accountId: ${user.accountId}`);
      return;
    }

    // 2. Validate file size — safety net phòng client không resize
    if (file.size > MAX_FILE_SIZE_BYTES) {
      this.logger.warn(
        `File too large: ${file.size} bytes — accountId: ${user.accountId}, max: ${MAX_FILE_SIZE_BYTES} bytes`
      );
      return; // bỏ qua, không throw — không làm gián đoạn bài thi
    }

    try {
      // Kiểm tra xem thí sinh có đang thi ko
      await this.getInProgressExamAttemptOrThrow(dto.examAttemptId);

      // 4. Đẩy vào queue — return ngay, không chờ gọi Python
      await this.faceVerificationQueue.faceVerification({
        examAttemptId: dto.examAttemptId,
        accountId: user.accountId,
        imageBuffer: file.buffer.toString('base64'),
        occurredAt: dto.occurredAt
      });
      this.logger.log(`Face check queued — attemptId: ${dto.examAttemptId}`);
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof BadRequestException) {
        this.logger.warn(`Skip verification — accountId: ${user.accountId}: ${error.message}`);
        return;
      }
      this.logger.error(`Failed to queue face verification — accountId: ${user.accountId}`, error);
    }
  }

  private async handleFailedVerifyFacePeriodically(fraudDetailDto: CreateFraudDetailDto) {
    return this.fraudDetailService.create(fraudDetailDto);
  }

  /**
   * Get exam attempt by id, return undefined if not found
   */
  private async getExamAttemptById(examAttemptId: string) {
    return this.examAttemptRepo.findById(examAttemptId);
  }

  async findByIdWithStudent(examAttemptId: string) {
    return this.examAttemptRepo.findByIdWithStudent(examAttemptId);
  }

  /**
   * Throw NotFoundException if examAttempt is undefined/null
   */
  private ensureExamAttemptFound(examAttempt: unknown): asserts examAttempt {
    if (!examAttempt) {
      throw new NotFoundException(SAFE_MESSAGES.NOT_FOUND);
    }
  }

  /**
   * Throw BadRequestException if examAttempt.status !== IN_PROGRESS
   */
  private ensureExamAttemptInProgress(examAttempt: { status: ExamAttemptStatus }) {
    if (examAttempt.status !== ExamAttemptStatus.IN_PROGRESS) {
      throw new BadRequestException(SAFE_MESSAGES.ACCESS_DENIED);
    }
  }

  /** Chỉ quản trị viên hoặc giám thị được phân công ca thi mới thao tác trên lượt làm bài của ca */
  async assertCanSupervise(examSessionId: string, account: { accountId: string; roleName: string }) {
    return this.examSessionService.assertCanMonitor(examSessionId, account);
  }

  /**
   * Lượt làm bài phải thuộc đúng sinh viên đang gọi API (chống IDOR)
   */
  async assertAttemptOwner(examAttemptId: string, studentId: string | undefined) {
    if (!UUID_PATTERN.test(examAttemptId ?? '')) {
      throw new BadRequestException(SAFE_MESSAGES.ACCESS_DENIED);
    }
    const examAttempt = await this.getExamAttemptById(examAttemptId);
    this.ensureExamAttemptFound(examAttempt);
    if (!studentId || examAttempt.studentId !== studentId) {
      throw new ForbiddenException(SAFE_MESSAGES.ACCESS_DENIED);
    }
    return examAttempt;
  }

  /**
   * Get in-progress exam attempt or throw
   */
  private async getInProgressExamAttemptOrThrow(examAttemptId: string) {
    const examAttempt = await this.getExamAttemptById(examAttemptId);
    this.ensureExamAttemptFound(examAttempt);
    this.ensureExamAttemptInProgress(examAttempt);
    return examAttempt;
  }

  /**
   * Get in-progress exam attempt with student or throw
   */
  private async getInProgressExamAttemptWithStudentOrThrow(examAttemptId: string) {
    const examAttempt = await this.findByIdWithStudent(examAttemptId);
    this.ensureExamAttemptFound(examAttempt);
    this.ensureExamAttemptInProgress(examAttempt);
    return examAttempt;
  }
}
