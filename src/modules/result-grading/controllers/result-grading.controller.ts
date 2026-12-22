import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiQuery } from '@nestjs/swagger';
import { ResponseMessage, User, Roles } from 'common/decorators';
import { IAccountRequest } from 'shared/interfaces';
import { SwaggerDoc } from 'common/swagger';
import { GradingStatus } from 'generated/prisma/enums';
import { SortOrder, UserRole } from 'common/enums';

import { ResultGradingService } from '../services/result-grading.service';
import { AssignGradersDto, GradeEssayDto, ReassignGraderDto, ResultGradingSearchDto, StartGradingDto } from '../dtos';

@ApiBearerAuth()
@Controller('result-gradings')
export class ResultGradingController {
  constructor(private readonly resultGradingService: ResultGradingService) {}

  @SwaggerDoc({
    summary: 'Get result grading list by current teacher',
    description: 'Retrieve result grading records assigned to the authenticated teacher.',
    status: 200
  })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Get('me')
  @ResponseMessage('Lấy ra danh sách thành công')
  async getByTeacherId(@User() account: IAccountRequest, @Query() query: ResultGradingSearchDto) {
    return this.resultGradingService.findByTeacherId(account.numberCode!, query);
  }

  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Get('')
  @SwaggerDoc({
    summary: 'Get grading list',
    description: 'Get paginated list of result gradings with search and filter'
  })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({ name: 'sortOrder', required: false, enum: SortOrder, example: SortOrder.DESC })
  @ApiQuery({ name: 'search', required: false, type: String, description: 'Search by student code or full name' })
  @ApiQuery({ name: 'examSessionCode', required: false, type: String, description: 'Filter by exam session code' })
  @ApiQuery({ name: 'status', required: false, enum: GradingStatus, description: 'Filter by grading status' })
  @ApiOkResponse({
    description: 'List of result gradings',
    schema: {
      example: {
        success: true,
        message: 'Lấy ra danh sách thành công',
        data: {
          items: [
            {
              resultGradingId: 'uuid',
              role: 'REVIEWER',
              status: 'ASSIGNED',
              totalScore: 8.5,
              studentCode: '26A4041675',
              studentFullName: 'Nguyen Van A',
              examSessionCode: 'EXAM-2023-01'
            }
          ],
          total: 1,
          page: 1,
          limit: 10
        }
      }
    }
  })
  @ResponseMessage('Lấy ra danh sách thành công')
  async findAll(@Query() query: ResultGradingSearchDto) {
    return this.resultGradingService.findAll(query);
  }

  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Get('exam-sessions/:examSessionCode/scores')
  @SwaggerDoc({
    summary: 'Get published score list by exam session code',
    description:
      'Get published scores by exam session code. Teacher can only access sessions from courses they teach; admin can access all courses.',
    status: 200
  })
  @ResponseMessage('Lấy danh sách điểm thành công')
  async getPublishedScoresByExamSessionCode(
    @Param('examSessionCode') examSessionCode: string,
    @User() account: IAccountRequest
  ) {
    return this.resultGradingService.getPublishedScoresByExamSessionCode(examSessionCode, account);
  }

  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Post('assign')
  @SwaggerDoc({
    summary: 'Assign graders by exam session',
    description:
      'Assign multiple teachers by role for all results in an exam session by examSessionCode using bulk createMany.',
    bodyType: AssignGradersDto,
    status: 201
  })
  @ResponseMessage('Phân công người chấm thành công')
  async assignGraders(@Body() dto: AssignGradersDto) {
    return this.resultGradingService.assignGraders(dto);
  }

  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Patch('reassign')
  @SwaggerDoc({
    summary: 'Reassign grader by exam session',
    description:
      'Reassign grading responsibility from old teacher to new teacher for all results in an exam session by role.',
    bodyType: ReassignGraderDto,
    status: 200
  })
  @ResponseMessage('Đổi người chấm thành công')
  async reassignGrader(@Body() dto: ReassignGraderDto) {
    return this.resultGradingService.reassignGrader(dto);
  }

  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Patch('essay/start')
  @SwaggerDoc({
    summary: 'Start grading essay',
    description:
      'Set grading status to GRADING when teacher starts grading. If current status is already GRADING, return current status without updating.',
    bodyType: StartGradingDto,
    status: 200
  })
  @ResponseMessage('Bắt đầu chấm tự luận thành công')
  async startGrading(@Body() dto: StartGradingDto, @User() account: IAccountRequest) {
    return this.resultGradingService.startGrading(dto, account);
  }

  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Patch('essay/grade')
  @SwaggerDoc({
    summary: 'Grade essay and publish by role',
    description:
      'Save grading to result_gradings. If grader role is not REVIEWER (e.g. FINAL_APPROVER), also update results in the same transaction.',
    bodyType: GradeEssayDto,
    status: 200
  })
  @ResponseMessage('Chấm tự luận thành công')
  async gradeEssay(@Body() dto: GradeEssayDto, @User() account: IAccountRequest) {
    return this.resultGradingService.gradeEssay(dto, account);
  }
}
