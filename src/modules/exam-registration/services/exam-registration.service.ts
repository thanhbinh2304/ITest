import { WrapperType } from 'common/types/wrapper.type';
import { BadRequestException, forwardRef, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { ExamSessionService } from 'modules/exam-session/services/exam-session.service';
import { ExamSessionStatus as PrismaExamSessionStatus } from 'generated/prisma/enums';
import { Prisma, ExamRegistrationStatusType } from 'generated/prisma/client';
import { SAFE_MESSAGES } from 'common/constants';
import { paginate } from 'shared/helpers';
import { StudentService } from 'modules/student/services/student.service';

import { ExamRegistrationRepository } from '../repositories/exam-registration.repository';
import { CreateExamRegistrationDto, ExamRegistrationSearchDto } from '../dtos';

@Injectable()
export class ExamRegistrationService {
  constructor(
    private readonly examRegistrationRepo: ExamRegistrationRepository,
    @Inject(forwardRef(() => ExamSessionService))
    private readonly examSessionService: WrapperType<ExamSessionService>,
    private readonly studentService: StudentService
  ) {}

  async createMany(examSessionId: string, examRegistrationDto: CreateExamRegistrationDto[]) {
    await this.examSessionService.ensureExamSessionValid(examSessionId, PrismaExamSessionStatus.NOT_STARTED);

    // Kiểm tra toàn bộ danh sách trước khi ghi để không lưu một phần (và chỉ rõ mã bị lỗi)
    const codes = examRegistrationDto.map((item) => item.studentCode.trim());
    const duplicatedInList = [...new Set(codes.filter((code, index) => codes.indexOf(code) !== index))];
    if (duplicatedInList.length > 0) {
      throw new BadRequestException(
        `Dữ liệu đã tồn tại: trùng mã sinh viên trong danh sách ${duplicatedInList.join(', ')}`
      );
    }
    const existing = await this.examRegistrationRepo.findManyByExamSessionIdAndStudentCodes(examSessionId, codes);
    if (existing.length > 0) {
      throw new BadRequestException(
        `Dữ liệu đã tồn tại: mã sinh viên đã đăng ký ca thi ${existing.map((item) => item.studentCode).join(', ')}`
      );
    }
    const known = new Set(
      (await this.studentService.getExistingStudentCodes(codes)).map((item) => item.studentCode.toLowerCase())
    );
    const unknown = codes.filter((code) => !known.has(code.toLowerCase()));
    if (unknown.length > 0) {
      throw new BadRequestException(`Mã sinh viên không tồn tại: ${unknown.join(', ')}`);
    }

    return await this.examRegistrationRepo.createMany(examSessionId, examRegistrationDto);
  }

  async existsInProgressExamSessionByStudentCode(examSessionId: string, studentCode: string) {
    return await this.examRegistrationRepo.existsInProgressExamSessionByStudentCode(examSessionId, studentCode);
  }

  async findByStudentCodeAndExamSessionId(examSessionId: string, studentCode: string) {
    return await this.examRegistrationRepo.findByStudentCodeAndExamSessionId(examSessionId, studentCode);
  }

  async findManyByExamSessionIdAndStudentCodes(examSessionId: string, studentCodes: string[]) {
    return await this.examRegistrationRepo.findManyByExamSessionIdAndStudentCodes(examSessionId, studentCodes);
  }

  async findInProgressExamSessionByStudentCode(examSessionId: string, studentCode: string) {
    return await this.examRegistrationRepo.findInProgressExamSessionByStudentCode(examSessionId, studentCode);
  }

  async findRegisteredInExamSessionByStudentCode(examSessionId: string, studentCode: string) {
    return await this.examRegistrationRepo.findRegisteredInExamSessionByStudentCode(examSessionId, studentCode);
  }

  async updateByStudentCodeAndExamSessionId(
    examSessionId: string,
    studentCode: string,
    data: Prisma.ExamRegistrationUpdateInput
  ) {
    return await this.examRegistrationRepo.updateByStudentCodeAndExamSessionId(examSessionId, studentCode, data);
  }

  async setStudentExamAccessState(examSessionId: string, studentCode: string, isAccessGranted: boolean) {
    if (isAccessGranted === true) {
      return this.unlockStudentExamAccessState(examSessionId, studentCode);
    }

    return this.lockStudentExamAccessState(examSessionId, studentCode);
  }

  async lockStudentExamAccessState(examSessionId: string, studentCode: string) {
    return this.updateByStudentCodeAndExamSessionId(examSessionId, studentCode, { isAccessGranted: false });
  }

  async unlockStudentExamAccessState(examSessionId: string, studentCode: string) {
    return this.updateByStudentCodeAndExamSessionId(examSessionId, studentCode, { isAccessGranted: true });
  }

  async setExamAccessState(examSessionId: string, isAccessGranted: boolean) {
    await this.examSessionService.ensureExamSessionValid(examSessionId);
    if (isAccessGranted === true) {
      return await this.unlockExamAccess(examSessionId);
    }

    return await this.lockExamAccess(examSessionId);
  }

  // Cấp/thu hồi hàng loạt chỉ áp dụng cho thí sinh REGISTERED (BR-REG-004-04 đã được xác nhận)
  async lockExamAccess(examSessionId: string) {
    return await this.examRegistrationRepo.updateByExamSessionId(
      examSessionId,
      { isAccessGranted: false },
      ExamRegistrationStatusType.REGISTERED
    );
  }

  async unlockExamAccess(examSessionId: string) {
    return await this.examRegistrationRepo.updateByExamSessionId(
      examSessionId,
      { isAccessGranted: true },
      ExamRegistrationStatusType.REGISTERED
    );
  }

  async softDeleteStudent(examSessionId: string, studentCode: string) {
    const registration = await this.findByStudentCodeAndExamSessionId(examSessionId, studentCode);
    if (!registration) {
      throw new NotFoundException(SAFE_MESSAGES.NOT_FOUND);
    }
    // Thí sinh đã bắt đầu làm bài thì không được hủy đăng ký (giữ lịch sử thi)
    if (registration.examAttempt) {
      throw new BadRequestException('Thí sinh đã bắt đầu làm bài, không thể hủy đăng ký');
    }

    return await this.updateByStudentCodeAndExamSessionId(examSessionId, studentCode, {
      status: ExamRegistrationStatusType.CANCELLED
    });
  }

  async findAll(examSessionId: string, query: ExamRegistrationSearchDto) {
    // Mã ca không tồn tại → lỗi (không trả danh sách rỗng); sai định dạng UUID bị chặn ở controller
    await this.examSessionService.ensureExamSessionValid(examSessionId);
    const [raw, total] = await Promise.all([
      this.examRegistrationRepo.findManyWithSearch(examSessionId, query),
      this.examRegistrationRepo.countWithSearch(examSessionId, query)
    ]);

    const normalizeStudentCode = (code?: string | null) => (code ?? '').trim().toLowerCase();

    const studentMap = new Map<string, string>(
      (await this.studentService.getExistingStudentCodes(raw.map((item) => item.studentCode))).map(
        (item): [string, string] => [normalizeStudentCode(item.studentCode), item.studentId]
      )
    );

    const data = raw.map((registration) => ({
      registrationId: registration.registrationId,
      candidateNumber: registration.candidateNumber,
      studentCode: registration.studentCode,
      fullName: registration.fullName,
      status: registration.status,
      isAccessGranted: registration.isAccessGranted,
      studentId: studentMap.get(normalizeStudentCode(registration.studentCode)) ?? null
    }));

    return paginate(data, total, query);
  }

  async findFullNameByStudentCodeAndSessionId(studentCode: string, examSessionId: string) {
    return this.examRegistrationRepo.findFullNameByStudentCodeAndSessionId(studentCode, examSessionId);
  }
}
