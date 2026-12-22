import { UserRole } from 'common/enums';
import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query, Req, UploadedFile } from '@nestjs/common';
import { ResponseMessage, User, Roles } from 'common/decorators';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiQuery } from '@nestjs/swagger';
import { SwaggerDoc } from 'common/swagger';
import { IAccountRequest } from 'shared/interfaces';
import { Request } from 'express';
import { ExamAttemptStatus, FraudLevel, FraudType } from 'generated/prisma/enums';
import { ImageUploadInterceptor } from 'common/interceptors';

import { VerifyFacePeriodicallyDto } from '../dtos/verify-face-periodically.dto';
import { ExamAttemptService } from '../services/exam-attempt.service';
import {
  EnableRetakePermissionDto,
  ForceSubmitSelectedDto,
  ReportFraudDto,
  SaveDraftDto,
  SaveStudentAnswerDto,
  SubmitExamDto,
  SetPauseStateDto,
  ExamAttemptBySessionSearchDto
} from '../dtos';

@ApiBearerAuth()
@Controller('exam-attempts')
export class ExamAttemptController {
  constructor(private readonly examAttemptService: ExamAttemptService) {}

  @SwaggerDoc({
    summary: 'Get exam attempts by exam session',
    description: 'Retrieve attempt list by exam session with optional status/fraudLevel filters.',
    status: 200
  })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({ name: 'status', required: false, enum: ExamAttemptStatus })
  @ApiQuery({ name: 'fraudLevel', required: false, enum: FraudLevel })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Get('exam-sessions/:examSessionId')
  @ResponseMessage('Lấy danh sách lượt thi theo ca thi thành công')
  async findManyByExamSessionId(
    @Param('examSessionId') examSessionId: string,
    @Query() query: ExamAttemptBySessionSearchDto,
    @User() account: IAccountRequest
  ) {
    return this.examAttemptService.findManyByExamSessionId(examSessionId, query, account);
  }

  @SwaggerDoc({
    summary: 'Manual save student answers',
    bodyType: SaveStudentAnswerDto,
    status: 200
  })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Post('save-answers/:examSessionId')
  @ResponseMessage('Lưu thành công')
  async save(
    @Param('examSessionId') examSessionId: string,
    @Body() dto: SaveStudentAnswerDto,
    @User() account: IAccountRequest
  ) {
    await this.examAttemptService.assertCanSupervise(examSessionId, account);
    return this.examAttemptService.manualSaveStudentAnswers(examSessionId, dto);
  }

  @Roles(UserRole.STUDENT)
  @Get(':exam-sessions/:examSessionId/me')
  @ResponseMessage('Lấy ra thông tin thành công')
  async getAttemptByExamSessionIdAndStudentId(
    @Param('examSessionId') examSessionId: string,
    @User() account: IAccountRequest
  ) {
    return this.examAttemptService.findByStudentIdAndExamSessionId(account.numberCode!, examSessionId);
  }
  @SwaggerDoc({
    summary: 'Set Exam-Attempt Pause State',
    bodyType: SetPauseStateDto
  })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Patch(':examSessionId/:studentId/pause-state')
  @ResponseMessage('Thay đổi trạng thái thành công')
  async setPauseState(
    @Param('examSessionId') examSessionId: string,
    @Param('studentId') studentId: string,
    @Body() dto: SetPauseStateDto,
    @User() account: IAccountRequest
  ) {
    await this.examAttemptService.assertCanSupervise(examSessionId, account);
    return this.examAttemptService.setPauseState(examSessionId, studentId, dto.isPaused);
  }

  @SwaggerDoc({
    summary: 'Force submit  exam attempts',
    bodyType: ForceSubmitSelectedDto
  })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Post(':examSessionId/force-submit/selected')
  @ResponseMessage('Thu bài thành công')
  async forceSubmitSelected(
    @Param('examSessionId') examSessionId: string,
    @Body() dto: ForceSubmitSelectedDto,
    @User() account: IAccountRequest
  ) {
    await this.examAttemptService.assertCanSupervise(examSessionId, account);
    return this.examAttemptService.forceSubmitExamAttempts(examSessionId, dto);
  }

  @SwaggerDoc({
    summary: 'Save draft answers',
    bodyType: SaveDraftDto,
    status: 201
  })
  @Roles(UserRole.STUDENT)
  @Post('draft')
  async saveDraft(@Body() dto: SaveDraftDto, @User() account: IAccountRequest) {
    return this.examAttemptService.saveDraft(dto.examSessionId, account.numberCode!, dto.changes);
  }

  @SwaggerDoc({
    summary: 'Submit exam attempt',
    bodyType: SubmitExamDto,
    status: 200
  })
  @Roles(UserRole.STUDENT)
  @Post(':examSessionId/submit')
  @ResponseMessage('Nộp bài thành công')
  async submitExam(
    @Param('examSessionId') examSessionId: string,
    @Body() dto: SubmitExamDto,
    @User() account: IAccountRequest
  ) {
    return await this.examAttemptService.studentSubmitExam(examSessionId, account.numberCode!, dto.answers);
  }

  @SwaggerDoc({
    summary: 'Enable retake permission',
    bodyType: EnableRetakePermissionDto,
    status: 200
  })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Patch('retake-permission')
  @ResponseMessage('Cấp quyền thi lại thành công')
  async enableRetakePermission(@Body() dto: EnableRetakePermissionDto, @User() account: IAccountRequest) {
    await this.examAttemptService.assertCanSupervise(dto.examSessionId, account);
    return this.examAttemptService.enableRetakePermission(dto);
  }

  @SwaggerDoc({
    summary: 'Report fraud event',
    bodyType: ReportFraudDto,
    status: 200
  })
  @Roles(UserRole.STUDENT)
  @Post(':examAttemptId/frauds')
  @ResponseMessage('Ghi nhận gian lận thành công')
  async reportFraud(
    @Param('examAttemptId') examAttemptId: string,
    @Body() dto: ReportFraudDto,
    @User() account: IAccountRequest
  ) {
    await this.examAttemptService.assertAttemptOwner(examAttemptId, account.numberCode);
    return this.examAttemptService.reportFraud(
      examAttemptId,
      dto.fraudType,
      dto.occurredAt ? new Date(dto.occurredAt) : undefined
    );
  }

  @Roles(UserRole.STUDENT)
  @Post(':examAttemptId/heartbeat')
  @HttpCode(200)
  async heartbeat(
    @Param('examAttemptId') examAttemptId: string,
    @Req() req: Request,
    @User() account: IAccountRequest
  ) {
    await this.examAttemptService.assertAttemptOwner(examAttemptId, account.numberCode);
    return this.examAttemptService.heartbeat(examAttemptId, req);
  }

  @SwaggerDoc({
    summary: 'Verify face periodically during exam',
    description:
      'Periodically verify the student face during an ongoing exam. Requires the exam session to be in progress and the student to be in the registration list.',
    status: 200
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['face', 'examAttemptId', 'occurredAt'],
      properties: {
        face: {
          type: 'string',
          format: 'binary',
          description: 'Ảnh khuôn mặt (jpg/jpeg/png/webp, tối đa 5MB)'
        },
        examAttemptId: {
          type: 'string',
          format: 'uuid',
          description: 'Exam attempt ID',
          example: '550e8400-e29b-41d4-a716-446655440000'
        },
        fraudType: {
          type: 'string',
          enum: Object.values(FraudType),
          description: 'Fraud type (optional)',
          example: 'TAB_SWITCHING'
        },
        occurredAt: {
          type: 'string',
          format: 'date-time',
          description: 'Occurred time',
          example: '2026-03-14T01:30:00.000Z'
        }
      }
    }
  })
  @ImageUploadInterceptor('face')
  @Roles(UserRole.STUDENT)
  @Post('exam-sessions/verify-face')
  @ResponseMessage('Xác thực khuôn mặt thành công')
  async verifyFacePeriodically(
    @Body() dto: VerifyFacePeriodicallyDto,
    @User() account: IAccountRequest,
    @UploadedFile() file: Express.Multer.File
  ) {
    await this.examAttemptService.assertAttemptOwner(dto.examAttemptId, account.numberCode);
    return this.examAttemptService.verifyFacePeriodically(
      file,
      { accountId: account.accountId, numberCode: account.numberCode! },
      dto
    );
  }
}
