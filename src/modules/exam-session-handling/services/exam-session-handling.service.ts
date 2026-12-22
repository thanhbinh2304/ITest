import { WrapperType } from 'common/types/wrapper.type';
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
    @Inject(forwardRef(() => ExamSessionSseService))
    private readonly examSessionSseService: WrapperType<ExamSessionSseService>,
    @Inject(forwardRef(() => ExamSessionService)) private readonly examSessionService: WrapperType<ExamSessionService>,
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

    // Mã lượt trên đường dẫn phải đúng là lượt của thí sinh/ca thi trong dữ liệu gửi
    if (examAttempt.examAttemptId !== examAttemptId) {
      if (!(await this.prisma.examAttempt.findUnique({ where: { examAttemptId }, select: { examAttemptId: true } }))) {
        throw new NotFoundException('Không tìm thấy dữ liệu');
      }
      throw new BadRequestException('Mã lượt làm bài không khớp với thí sinh và ca thi');
    }

    const nextStatus = this.mapAttemptStatusByHandlingType(dto.type);
    const activeStatuses: ExamAttemptStatus[] = [
      ExamAttemptStatus.IN_PROGRESS,
      ExamAttemptStatus.PAUSE,
      ExamAttemptStatus.DISCONNECTED
    ];
    // Không ghi đè lượt đã kết thúc (đã nộp / đã chuyển ca)
    if (nextStatus && !activeStatuses.includes(examAttempt.status)) {
      throw new BadRequestException('Lượt làm bài đã kết thúc, không thể áp dụng hình thức xử lý này');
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

      // Đình chỉ được chốt bài bên dưới (COMPLETED + end_time + kết quả); chuyển ca chỉ đổi trạng thái
      if (nextStatus === ExamAttemptStatus.TRANSFERRED) {
        await tx.examAttempt.update({
          where: { examAttemptId },
          data: { status: nextStatus }
        });
      }

      return created;
    });

    if (nextStatus === ExamAttemptStatus.COMPLETED) {
      // Thu bài theo bản nháp hiện có: chấm điểm, lưu bài làm, đặt COMPLETED và end_time
      await this.examAttemptService.closeOneAttempt(dto.examSessionId, examAttempt);
    }

    // Gửi SSE cho thí sinh với type xử lý
    this.examSessionSseService.notifySessionHandlingEvent(
      result.examSessionId,
      result.studentId,
      result.type,
      result.reason
    );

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
