import { IsEnum, IsOptional } from 'class-validator';
import { ExamAttemptStatus, FraudLevel } from 'generated/prisma/enums';
import { SearchDto } from 'shared/base';

export class ExamAttemptBySessionSearchDto extends SearchDto {
  @IsOptional()
  @IsEnum(ExamAttemptStatus)
  status?: ExamAttemptStatus;

  @IsOptional()
  @IsEnum(FraudLevel)
  fraudLevel?: FraudLevel;
}
