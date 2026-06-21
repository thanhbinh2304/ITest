import { Transform, Type } from 'class-transformer';
import { IsEnum, IsNumber, IsOptional, IsString } from 'class-validator';
import { SortOrder } from 'common/enums';
import { PaginationDto } from 'shared/base';

export class ResultSearchDto extends PaginationDto {
  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  studentCode?: string;

  @IsOptional()
  @IsString()
  examSessionId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  minTotalScore?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  maxTotalScore?: number;

  @IsOptional()
  @Transform(({ value }) => {
    if (value === undefined || value === null || value === '') return undefined;

    const normalized = String(value).trim().toLowerCase();
    if (normalized === '0' || normalized === 'desc') return SortOrder.DESC;
    if (normalized === '1' || normalized === 'asc') return SortOrder.ASC;

    return value;
  })
  @IsEnum(SortOrder)
  sortOrder: SortOrder = SortOrder.DESC;
}
