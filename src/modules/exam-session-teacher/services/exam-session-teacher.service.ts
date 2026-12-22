import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { SAFE_MESSAGES } from 'common/constants';
import { ExamSessionStatus } from 'generated/prisma/client';
import { TeacherService } from 'modules/teacher/services/teacher.service';

import { ExamSessionTeacherRepository } from '../repositories/exam-session-teacher.repository';
import { CreateExamSessionTeacherDto } from '../dtos';
import { StatusFilter, ValidateInvigilatorAssignmentOptions } from '../types';
import { throwIfScheduleConflict } from '../utils/schedule-conflict';

@Injectable()
export class ExamSessionTeacherService {
  constructor(
    private readonly examSessionTeacherRepo: ExamSessionTeacherRepository,
    private readonly teacherService: TeacherService
  ) {}

  async create(dto: CreateExamSessionTeacherDto) {
    const { examSessionId, teacherIds } = dto;
    const uniqueTeacherIds = Array.from(new Set(teacherIds));

    if (uniqueTeacherIds.length === 0) {
      throw new BadRequestException('Danh sách giám thị không được để trống');
    }

    const examSession = await this.examSessionTeacherRepo.findExamSessionById(examSessionId);
    if (!examSession) {
      throw new NotFoundException('Không tìm thấy dữ liệu');
    }

    const existedAssignments = await this.examSessionTeacherRepo.findByExamSessionIdAndTeacherIds(
      examSessionId,
      uniqueTeacherIds
    );

    if (existedAssignments.length > 0) {
      throw new BadRequestException({
        message: 'Giáo viên đã được phân công coi ca thi này'
      });
    }

    if (examSession) {
      // Chặn trùng lịch theo khoảng thời gian (không chỉ cùng giờ bắt đầu)
      throwIfScheduleConflict(
        await this.examSessionTeacherRepo.findActiveAssignmentsWithSchedule(uniqueTeacherIds, examSessionId),
        examSession.date,
        examSession.duration
      );
    }

    const result = await this.examSessionTeacherRepo.createMany(
      uniqueTeacherIds.map((teacherId) => ({
        examSessionId,
        teacherId
      }))
    );

    return {
      count: result.count,
      examSessionId,
      teacherIds: uniqueTeacherIds
    };
  }

  /**
   * Tìm phân công giám thị cho một ca thi và tài khoản giám thị cụ thể
   * với trạng thái ca thi là IN_PROGRESS (đang diễn ra).
   */
  async findInProgressInvigilatorAssignment(examSessionId: string, invigilatorAccountId: string) {
    return this.findInvigilatorAssignment(examSessionId, invigilatorAccountId, {
      type: 'allow',
      statuses: [ExamSessionStatus.IN_PROGRESS]
    });
  }

  /**
   * Tìm phân công giám thị cho một ca thi và tài khoản giám thị,
   * có thể lọc theo trạng thái nếu cần.
   */
  async findInvigilatorAssignment(examSessionId: string, invigilatorAccountId: string, statusFilter?: StatusFilter) {
    return this.examSessionTeacherRepo.findInvigilatorAssignment(examSessionId, invigilatorAccountId, statusFilter);
  }

  /**
   * Kiểm tra phân công giám thị tồn tại và ca thi đang ở trạng thái IN_PROGRESS.
   * Nếu không hợp lệ sẽ ném ra exception.
   */
  async validateInProgressInvigilatorAssignment(examSessionId: string, invigilatorAccountId: string) {
    return this.validateInvigilatorAssignment(examSessionId, invigilatorAccountId, {
      statusFilter: {
        type: 'allow',
        statuses: [ExamSessionStatus.IN_PROGRESS]
      }
    });
  }

  /**
   * Kiểm tra phân công giám thị tồn tại và ca thi chưa kết thúc (không ở trạng thái FINISHED).
   * Nếu không hợp lệ sẽ ném ra exception.
   */
  async validateNotFinishedInvigilatorAssignment(examSessionId: string, invigilatorAccountId: string) {
    return this.validateInvigilatorAssignment(examSessionId, invigilatorAccountId, {
      statusFilter: {
        type: 'exclude',
        statuses: [ExamSessionStatus.FINISHED]
      }
    });
  }

  /**
   * Kiểm tra phân công giám thị cho một ca thi và tài khoản giám thị cụ thể.
   * Kiểm tra sự tồn tại của phân công, trạng thái ca thi và vai trò giám thị.
   * Nếu không hợp lệ sẽ ném ra exception.
   */
  async validateInvigilatorAssignment(
    examSessionId: string,
    invigilatorAccountId: string,
    options?: ValidateInvigilatorAssignmentOptions
  ) {
    const statusFilter = options?.statusFilter;
    const assignment = await this.findInvigilatorAssignment(examSessionId, invigilatorAccountId, statusFilter);

    if (assignment) {
      return;
    }

    const [examSession, isInvigilator] = await Promise.all([
      this.examSessionTeacherRepo.findExamSessionStatusById(examSessionId),
      this.teacherService.findTeacherIdByAccountId(invigilatorAccountId)
    ]);

    const status = examSession?.status;

    if (!status) {
      throw new NotFoundException('Ca thi không tồn tại');
    }

    if (
      (statusFilter?.type === 'allow' && !statusFilter.statuses.includes(status)) ||
      (statusFilter?.type === 'exclude' && statusFilter.statuses.includes(status))
    ) {
      throw new BadRequestException(SAFE_MESSAGES.ACCESS_DENIED);
    }

    if (!isInvigilator) {
      throw new BadRequestException('Người dùng không phải giám thị');
    }

    throw new BadRequestException('Giám thị không thuộc ca thi này');
  }

  async findByExamSessionId(examSessionId: string) {
    const examSession = await this.examSessionTeacherRepo.findExamSessionById(examSessionId);

    if (!examSession) {
      throw new NotFoundException('Exam session not found');
    }

    return await this.examSessionTeacherRepo.findByExamSessionId(examSessionId);
  }

  async deleteById(examSessionTeacherId: string) {
    const assignment = await this.examSessionTeacherRepo.findAssignmentWithSessionStatus(examSessionTeacherId);
    if (!assignment) {
      throw new NotFoundException('Không tìm thấy dữ liệu');
    }
    // Ca đang diễn ra / tạm dừng phải luôn có giám thị phụ trách
    if (assignment.examSession.status !== ExamSessionStatus.NOT_STARTED) {
      throw new BadRequestException('Không thể gỡ giám thị khi ca thi đã bắt đầu hoặc đã kết thúc');
    }
    return this.examSessionTeacherRepo.deleteById(examSessionTeacherId);
  }

  async isTeacherAssignedToSession(teacherAccountId: string, examSessionId: string) {
    return this.examSessionTeacherRepo.isTeacherAssignedToSession(teacherAccountId, examSessionId);
  }
}
