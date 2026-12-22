import { ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { ExamSessionStatus } from 'common/enums';
import { IsBoolean, IsEnum, IsNotEmpty, IsOptional } from 'class-validator';

import { CreateExamSessionDto } from './create-exam-session.dto';

export class UpdateExamSessionDto extends PartialType(
  OmitType(CreateExamSessionDto, ['examSessionCode', 'examSetId'] as const)
) {
  @ApiPropertyOptional({
    description: 'Exam session status (optional, defaults to NOT_STARTED if not provided)',
    enum: ExamSessionStatus,
    example: ExamSessionStatus.IN_PROGRESS
  })
  @IsEnum(ExamSessionStatus)
  @IsOptional()
  status?: ExamSessionStatus;

  @IsBoolean()
  @IsNotEmpty()
  isLocked?: boolean;
}
