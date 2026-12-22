import { IsEnum, IsOptional, IsString } from 'class-validator';
import { GradingStatus } from 'generated/prisma/enums';
import { SearchDto } from 'shared/base';

export class ResultGradingSearchDto extends SearchDto {
  @IsEnum(GradingStatus)
  @IsOptional()
  status?: GradingStatus;

  @IsString()
  @IsOptional()
  examSessionCode: string;
}
