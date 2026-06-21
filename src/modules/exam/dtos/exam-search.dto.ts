import { IsEnum, IsOptional } from 'class-validator';
import { ExamSortBy } from 'common/enums/sort-by.enum';
import { ExamStatus } from 'generated/prisma/enums';
import { SearchDto } from 'shared/base';

export class ExamSearchDto extends SearchDto {
  @IsOptional()
  @IsEnum(ExamSortBy)
  sortBy: ExamSortBy = ExamSortBy.CREATED_AT;

  @IsOptional()
  @IsEnum(ExamStatus)
  status: ExamStatus;
}
