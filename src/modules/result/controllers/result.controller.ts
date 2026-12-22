import { UserRole } from 'common/enums';
import { Controller, Get, Param, Query } from '@nestjs/common';
import { ResponseMessage, User, Roles } from 'common/decorators';
import { SwaggerDoc } from 'common/swagger';
import { ApiBearerAuth, ApiParam, ApiQuery } from '@nestjs/swagger';
import { IAccountRequest } from 'shared/interfaces';

import { ResultService } from '../services/result.service';
import { ResultSearchDto } from '../dtos';

@ApiBearerAuth()
@Controller('results')
export class ResultController {
  constructor(private readonly resultService: ResultService) {}

  @Roles(UserRole.STUDENT)
  @Get('me')
  @SwaggerDoc({
    summary: 'Get results by current student',
    description:
      'Retrieve all results of the current student (studentId from access token). Returns resultId, examSessionId, examSessionCode, studentId, studentCode, fullName, scoreDetail, and status.',
    status: 200
  })
  @ResponseMessage('Lấy kết quả theo thí sinh thành công')
  async getResultsByStudent(@User() account: IAccountRequest) {
    const studentId = account.numberCode;

    return this.resultService.getResultsByStudentId(studentId!);
  }

  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Get('search')
  @SwaggerDoc({
    summary: 'Search results with pagination',
    description: 'Search results by studentCode, examSessionId, and totalScore range. Sort by totalScore.',
    status: 200
  })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({ name: 'studentCode', required: false, type: String, example: 'SV001' })
  @ApiQuery({ name: 'examSessionId', required: false, type: String })
  @ApiQuery({ name: 'minTotalScore', required: false, type: Number, example: 5 })
  @ApiQuery({ name: 'maxTotalScore', required: false, type: Number, example: 9 })
  @ApiQuery({
    name: 'sortOrder',
    required: false,
    enum: ['asc', 'desc'],
    description: 'Sort by totalScore (asc or desc). Also accepts legacy values: 0 = desc, 1 = asc.'
  })
  @ResponseMessage('Tìm kiếm kết quả thành công')
  async searchResults(@Query() query: ResultSearchDto) {
    return this.resultService.searchResults(query);
  }

  @Get(':resultId')
  @SwaggerDoc({
    summary: 'Get result by resultId',
    description: 'Retrieve a result by resultId. Returns the same fields as search API and includes scoreDetail.',
    status: 200
  })
  @ApiParam({
    name: 'resultId',
    type: String,
    description: 'Result ID'
  })
  @ResponseMessage('Lấy chi tiết kết quả thành công')
  async getResultById(@Param('resultId') resultId: string) {
    return this.resultService.getResultById(resultId);
  }

  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Get(':resultId/essay-answers/grading')
  @SwaggerDoc({
    summary: 'Get student essay answers for grading by result id',
    description: 'Retrieve student essay answers using resultId for teacher grading flow.',
    status: 200
  })
  @ApiParam({
    name: 'resultId',
    type: String,
    description: 'Result ID used to fetch essay answers for grading'
  })
  async getStudentEssayAnswersForGrading(@Param('resultId') resultId: string) {
    return this.resultService.getStudentEssayAnswersForGrading(resultId);
  }
}
