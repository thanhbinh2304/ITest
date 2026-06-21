import { IsEnum, IsOptional } from 'class-validator';
import { ExamRegistrationStatusType } from 'generated/prisma/enums';
import { SearchDto } from 'shared/base';

export class ExamRegistrationSearchDto extends SearchDto {
  @IsOptional()
  @IsEnum(ExamRegistrationStatusType)
  status?: ExamRegistrationStatusType;
}
