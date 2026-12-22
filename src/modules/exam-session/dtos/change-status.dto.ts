import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty } from 'class-validator';
import { ExamSessionStatus } from 'common/enums';

export class ChangeExamSessionStatusDto {
  @ApiProperty({
    enum: ExamSessionStatus,
    example: 'IN_PROGRESS'
  })
  @IsEnum(ExamSessionStatus)
  @IsNotEmpty()
  status: ExamSessionStatus;
}
