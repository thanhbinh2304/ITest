import { IsDateString, IsEnum, IsOptional, IsString } from 'class-validator';
import { ExamSessionSortBy } from 'common/enums/sort-by.enum';
import { ExamSessionStatus } from 'generated/prisma/enums';
import { SearchDto } from 'shared/base';

export class ExamSessionSearchDto extends SearchDto {
  @IsOptional()
  @IsEnum(ExamSessionSortBy)
  sortBy: ExamSessionSortBy = ExamSessionSortBy.DATE;

  @IsOptional()
  @IsDateString()
  date?: string;

  @IsOptional()
  @IsEnum(ExamSessionStatus)
  status?: ExamSessionStatus;
}
