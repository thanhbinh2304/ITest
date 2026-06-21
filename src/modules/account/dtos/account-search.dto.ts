import { IsEnum, IsOptional, IsString } from 'class-validator';
import { BaseSortBy } from 'common/enums/sort-by.enum';
import { AccountType } from 'generated/prisma/enums';
import { SearchDto } from 'shared/base';

export class AccountSearchDto extends SearchDto {
  @IsOptional()
  @IsEnum(BaseSortBy)
  sortBy: BaseSortBy = BaseSortBy.CREATED_AT;

  @IsOptional()
  @IsEnum(AccountType)
  type?: AccountType;

  @IsOptional()
  @IsString()
  roleName?: string;
}
