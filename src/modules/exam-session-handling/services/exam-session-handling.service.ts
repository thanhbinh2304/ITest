import {
  Injectable,
  NotFoundException,
  Inject,
  forwardRef,
  BadRequestException,
  ForbiddenException
} from '@nestjs/common';
import { ExamSessionSseService } from 'modules/exam-session/services/exam-session-sse.service';
import { ExamSessionService } from 'modules/exam-session/services/exam-session.service';
import { ExamAttemptStatus, ExamSessionStatus, ProctoringHandleType } from 'generated/prisma/enums';
import { SAFE_MESSAGES } from 'common/constants';
import { paginate } from 'shared/helpers';
import { PrismaService } from 'modules/prisma/prisma.service';
import { ExamSessionTeacherService } from 'modules/exam-session-teacher/services/exam-session-teacher.service';
import { ExamAttemptService } from 'modules/exam-attempt/services/exam-attempt.service';

import { CreateExamSessionHandlingDto, ExamSessionHandlingResponseDto, ExamSessionHandlingSearchDto } from '../dtos';
import {
  ExamSessionHandlingRepository,
  ExamSessionHandlingWithInfo
} from '../repositories/exam-session-handling.repository';

@Injectable()
export class ExamSessionHandlingService {
  constructor(
    private readonly examSessionHandlingRepo: ExamSessionHandlingRepository,
    private readonly prisma: PrismaService,
    @Inject(forwardRef(() => ExamSessionSseService)) private readonly examSessionSseService: ExamSessionSseService,
    @Inject(forwardRef(() => ExamSessionService)) private readonly examSessionService: ExamSessionService,
    private readonly examSessionTeacherService: ExamSessionTeacherService,
    private readonly examAttemptService: ExamAttemptService
  ) {}

  async create(examAttemptId: string, dto: CreateExamSessionHandlingDto, createdBy: string) {
    // 1. Check if exam session is in progress
    const status = await this.examSessionService.findStatusById(dto.examSessionId);
    if (status !== ExamSessionStatus.IN_PROGRESS) {
      throw new BadRequestException(SAFE_MESSAGES.ACCESS_DENIED);
    }

    // 2. Check if createdBy is a proctor (teacher) of the session
    const isTeacherAssignedToSession = await this.examSessionTeacherService.isTeacherAssignedToSession(
      createdBy,
      dto.examSessionId
    );

    if (!isTeacherAssignedToSession) {
      throw new ForbiddenException(SAFE_MESSAGES.ACCESS_DENIED);
    }

    // 3. Check if student belongs to this exam session via examAttempt
    const examAttempt = await this.examAttemptService.findByStudentIdAndExamSessionId(dto.studentId, dto.examSessionId);

    if (!examAttempt) {
      throw new NotFoundException('Thí sinh không thuộc ca thi này');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const created = await tx.examSessionHandling.create({
        data: {
          reason: dto.reason,
          studentId: dto.studentId,
          examSessionId: dto.examSessionId,
          createdBy,
          type: dto.type
        }
      });

      const nextStatus = this.mapAttemptStatusByHandlingType(dto.type);

      if (nextStatus) {
        await tx.examAttempt.update({
          where: { examAttemptId },
          data: { status: nextStatus }
        });
      }

      return created;
    });

    // Gửi SSE cho thí sinh với type xử lý
    this.examSessionSseService.notifySessionHandlingEvent(result.examSessionId, result.studentId, result.type);

    return result;
  }

  async findAll(query: ExamSessionHandlingSearchDto) {
    const [data, total] = await Promise.all([
      this.examSessionHandlingRepo.findManyWithSearch(query),
      this.examSessionHandlingRepo.countWithSearch(query)
    ]);

    const mapped = data.map((item) => this.toResponse(item));

    return paginate(mapped, total, query);
  }

  private toResponse(item: ExamSessionHandlingWithInfo): ExamSessionHandlingResponseDto {
    return {
      examSessionHandlingId: item.examSessionHandlingId,
      reason: item.reason,
      studentId: item.studentId,
      studentCode: item.student?.studentCode ?? null,
      examSessionId: item.examSessionId,
      examSessionCode: item.examSession?.examSessionCode ?? null,
      teacherId: item.createdBy,
      teacherName: item.creator?.profile?.fullName ?? null,
      createdAt: item.createdAt,
      type: item.type
    };
  }

  private mapAttemptStatusByHandlingType(type: ProctoringHandleType): ExamAttemptStatus | null {
    if (type === ProctoringHandleType.STOP_FOR_SESSION_TRANSFER) {
      return ExamAttemptStatus.TRANSFERRED;
    }

    if (type === ProctoringHandleType.SUSPENSION) {
      return ExamAttemptStatus.COMPLETED;
    }

    return null;
  }
}
