import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  MessageEvent,
  Param,
  ParseArrayPipe,
  Patch,
  Post,
  Query,
  Req,
  Sse,
  UploadedFile
} from '@nestjs/common';
import { SAFE_MESSAGES } from 'common/constants';
import { ResponseMessage, User, Roles } from 'common/decorators';
import { IAccountRequest } from 'shared/interfaces';
import { ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { SwaggerDoc } from 'common/swagger';
import { SortOrder, UserRole } from 'common/enums';
import { ExamSessionSortBy } from 'common/enums/sort-by.enum';
import { ExamSessionStatus } from 'generated/prisma/enums';
import { Observable, Subject } from 'rxjs';
import { map, takeUntil } from 'rxjs/operators';
import { ImageUploadInterceptor } from 'common/interceptors';
import { Request } from 'express';
import requestIp from 'request-ip';

import { ExamSessionService } from '../services/exam-session.service';
import { ExamSessionSseService } from '../services/exam-session-sse.service';
import {
  CreateExamSessionDto,
  ExamSessionCompactSearchDto,
  ExamSessionSearchDto,
  LockStateDto,
  SetPauseStateDto,
  TeacherExamSessionSearchDto
} from '../dtos';
import { ChangeExamSessionStatusDto } from '../dtos/change-status.dto';

@ApiBearerAuth()
@Controller('exam-sessions')
export class ExamSessionController {
  constructor(
    private readonly examSessionService: ExamSessionService,
    private readonly examSessionSseService: ExamSessionSseService
  ) {}

  @SwaggerDoc({
    summary: 'Get All Exam Sessions',
    description: 'Retrieve exam sessions with pagination and filter by examSessionCode, date, status.',
    status: 200
  })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({ name: 'examSessionCode', required: false, type: String, example: 'ES001' })
  @ApiQuery({ name: 'date', required: false, type: String, example: '2026-03-06' })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ExamSessionStatus,
    example: ExamSessionStatus.NOT_STARTED
  })
  @ApiQuery({
    name: 'sortOrder',
    required: false,
    enum: SortOrder,
    description: 'Sort order (desc or asc). Also accepts legacy values: 0 = desc, 1 = asc.',
    example: SortOrder.DESC
  })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    enum: ExamSessionSortBy,
    description: 'Sort field for exam sessions.'
  })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Get()
  @ResponseMessage('Lấy danh sách ca thi thành công')
  async findAll(@Query() query: ExamSessionSearchDto) {
    return this.examSessionService.findAll(query);
  }

  @SwaggerDoc({
    summary: 'Search Exam Sessions (Compact)',
    description:
      'Search exam sessions with pagination by examSessionCode, returns only examSessionId and examSessionCode.',
    status: 200
  })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({ name: 'examSessionCode', required: false, type: String, example: 'ES001' })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Get('search')
  @ResponseMessage('Tìm kiếm ca thi thành công')
  async searchCompact(@Query() query: ExamSessionCompactSearchDto) {
    return this.examSessionService.searchCompact(query);
  }

  @SwaggerDoc({
    summary: 'Get My Exam Sessions',
    description: 'Retrieve exam sessions for the currently logged-in student or teacher with pagination and filters.',
    status: 200
  })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({ name: 'examSessionCode', required: false, type: String, example: 'ES001' })
  @ApiQuery({ name: 'date', required: false, type: String, example: '2026-03-06' })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ExamSessionStatus,
    example: ExamSessionStatus.NOT_STARTED
  })
  @ApiQuery({
    name: 'sortOrder',
    required: false,
    enum: SortOrder,
    description: 'Sort order (desc or asc). Also accepts legacy values: 0 = desc, 1 = asc.',
    example: SortOrder.DESC
  })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    enum: ExamSessionSortBy,
    description: 'Sort field for exam sessions.'
  })
  @Roles(UserRole.STUDENT)
  @Get('my-sessions')
  @ResponseMessage('Lấy danh sách ca thi của tài khoản hiện tại thành công')
  async findMySessions(@User() account: IAccountRequest, @Query() query: ExamSessionSearchDto) {
    return this.examSessionService.findMySessions(
      { roleName: account.roleName, numberCode: account.numberCode! },
      query
    );
  }

  @SwaggerDoc({
    summary: 'Get Teacher Exam Sessions',
    description:
      'Retrieve exam sessions for the currently logged-in teacher by course. Returns only sessions from courses the teacher is assigned to teach.',
    status: 200
  })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({
    name: 'courseId',
    required: true,
    type: String,
    description: 'Course ID selected from teacher course list'
  })
  @ApiQuery({ name: 'examSessionCode', required: false, type: String, example: 'ES001' })
  @ApiQuery({ name: 'date', required: false, type: String, example: '2026-03-06' })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ExamSessionStatus,
    example: ExamSessionStatus.NOT_STARTED
  })
  @ApiQuery({
    name: 'sortOrder',
    required: false,
    enum: SortOrder,
    description: 'Sort order (desc or asc). Also accepts legacy values: 0 = desc, 1 = asc.',
    example: SortOrder.DESC
  })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    enum: ExamSessionSortBy,
    description: 'Sort field for exam sessions.'
  })
  @Roles(UserRole.TEACHER)
  @Get('teacher-sessions')
  @ResponseMessage('Lấy danh sách ca thi của giảng viên theo môn học thành công')
  async findTeacherSessions(@User() account: IAccountRequest, @Query() query: TeacherExamSessionSearchDto) {
    return this.examSessionService.findTeacherSessions(
      { accountId: account.accountId, numberCode: account.numberCode },
      query
    );
  }

  @SwaggerDoc({
    summary: 'Get Exam Session Detail',
    description: 'Retrieve detail of a specific exam session.',
    status: 200
  })
  @Get(':examSessionId')
  @ResponseMessage('Lấy thông tin chi tiết ca thi thành công')
  async findDetail(@Param('examSessionId') examSessionId: string) {
    return this.examSessionService.findDetailSummaryById(examSessionId);
  }

  @SwaggerDoc({
    summary: 'Create Exam-Session',
    bodyType: CreateExamSessionDto
  })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Post('')
  @ResponseMessage('Tạo ca thi thành công')
  async create(@Body() dto: CreateExamSessionDto, @User() account: IAccountRequest) {
    return this.examSessionService.create(dto, account.accountId);
  }

  @SwaggerDoc({
    summary: 'CreateMany Exam-Session',
    bodyType: CreateExamSessionDto,
    isArray: true
  })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Post('bulk')
  @ResponseMessage('Thêm danh sách ca thi thành công')
  async createMany(
    @Body(new ParseArrayPipe({ items: CreateExamSessionDto, whitelist: true, forbidNonWhitelisted: true }))
    dto: CreateExamSessionDto[],
    @User() account: IAccountRequest
  ) {
    return this.examSessionService.createMany(dto, account.accountId);
  }

  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Patch(':examSessionId/status')
  @ResponseMessage('Thay đổi trạng thái thành công')
  async changeStatus(@Param('examSessionId') examSessionId: string, @Body() dto: ChangeExamSessionStatusDto) {
    return await this.examSessionService.changeStatus(examSessionId, dto);
  }

  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Post(':examSessionId/close')
  @ResponseMessage('Đóng ca thi thành công')
  async closeExamSession(@Param('examSessionId') examSessionId: string, @User() account: IAccountRequest) {
    await this.examSessionService.assertCanMonitor(examSessionId, account);
    return this.examSessionService.closeExamSession(examSessionId);
  }

  @Roles(UserRole.STUDENT)
  @Post(':examSessionId/join')
  @ImageUploadInterceptor('face')
  @ResponseMessage('Vào phòng thi thành công')
  async joinExamSession(
    @Param('examSessionId') examSessionId: string,
    @Req() request: Request,
    @User() account: IAccountRequest,
    @UploadedFile() file?: Express.Multer.File
  ) {
    const ip = requestIp.getClientIp(request);

    return await this.examSessionService.joinExamSession(
      examSessionId, // ← lấy từ param truyền vào
      { ip, accountId: account.accountId, numberCode: account.numberCode! },
      file
    );
  }

  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Patch(':examSessionId/lock-state')
  async setExamSessionLockState(
    @Param('examSessionId') examSessionId: string,
    @Body() dto: LockStateDto,
    @User() account: IAccountRequest
  ) {
    await this.examSessionService.assertCanMonitor(examSessionId, account);
    return this.examSessionService.setExamSessionLockState(examSessionId, dto.isLocked);
  }

  @SwaggerDoc({
    summary: 'Set Exam-Session Pause State',
    bodyType: SetPauseStateDto
  })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Patch(':examSessionId/pause-state')
  async setPauseState(
    @Param('examSessionId') examSessionId: string,
    @Body() dto: SetPauseStateDto,
    @User() account: IAccountRequest
  ) {
    await this.examSessionService.assertCanMonitor(examSessionId, account);
    return this.examSessionService.setPauseState(examSessionId, dto.isPaused);
  }

  // @Post(':examSessionId/join')
  // @ResponseMessage('Vào phòng thi thành công')
  // async joinExam(
  //   @Param('examSessionId') examSessionId: string,
  //   @Body() dto: { studentId: string; studentName: string }
  // ) {
  //   return await this.examSessionService.studentJoinExam(examSessionId, dto.studentId, dto.studentName);
  // }

  // @Post(':examSessionId/report-violation')
  // @ResponseMessage('Báo cáo vi phạm thành công')
  // async reportViolation(
  //   @Param('examSessionId') examSessionId: string,
  //   @Body() dto: { studentId: string; studentName: string; violationType: string; details?: any }
  // ) {
  //   return await this.examSessionService.reportViolation(
  //     examSessionId,
  //     dto.studentId,
  //     dto.studentName,
  //     dto.violationType,
  //     dto.details
  //   );
  // }
  // ─────────────────────────────────────────────
  // Teacher SSE — nhận toàn bộ events của ca thi
  // ─────────────────────────────────────────────

  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Sse(':examSessionId/events')
  @SwaggerDoc({
    summary: 'SSE stream for exam session dashboard updates (for proctors)',
    description: 'Real-time events stream for proctors to monitor exam session'
  })
  async streamEvents(
    @Req() req: Request,
    @Param('examSessionId') examSessionId: string,
    @User() account: IAccountRequest
  ): Promise<Observable<MessageEvent>> {
    // Kiểm tra trước khi mở luồng để trả 403/404 thay vì 200
    await this.examSessionService.assertCanMonitor(examSessionId, account);
    const disconnect$ = new Subject<void>();

    req.on('close', () => {
      disconnect$.next();
      disconnect$.complete();
    });

    return this.examSessionSseService.subscribeToSession(examSessionId).pipe(
      takeUntil(disconnect$),
      map((event) => ({
        data: event,
        type: event.type
      }))
    );
  }

  // ─────────────────────────────────────────────
  // Student SSE — chỉ nhận events dành riêng cho student đó
  // ─────────────────────────────────────────────

  @Roles(UserRole.STUDENT)
  @Sse(':examSessionId/student-events/:studentId')
  @SwaggerDoc({
    summary: 'SSE stream for individual student (proctoring handle, retake, ...)',
    description: 'Real-time events stream for a specific student in an exam session'
  })
  streamStudentEvents(
    @Req() req: Request,
    @Param('examSessionId') examSessionId: string,
    @Param('studentId') studentId: string,
    @User() account: IAccountRequest
  ): Observable<MessageEvent> {
    // Sinh viên chỉ được nghe luồng sự kiện của chính mình
    if (account.numberCode !== studentId) {
      throw new ForbiddenException(SAFE_MESSAGES.ACCESS_DENIED);
    }
    const disconnect$ = new Subject<void>();

    req.on('close', () => {
      disconnect$.next();
      disconnect$.complete();
    });

    return this.examSessionSseService.subscribeStudent(examSessionId, studentId).pipe(
      takeUntil(disconnect$),
      map((event) => ({
        data: event,
        type: event.type
      }))
    );
  }
}
