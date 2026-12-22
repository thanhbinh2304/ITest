import { IsEnum, IsOptional } from 'class-validator';
import { ExamSetSortBy } from 'common/enums/sort-by.enum';
import { SearchDto } from 'shared/base';

export class ExamSetSearchDto extends SearchDto {
  @IsOptional()
  @IsEnum(ExamSetSortBy)
  sortBy: ExamSetSortBy = ExamSetSortBy.CREATED_AT;
}
