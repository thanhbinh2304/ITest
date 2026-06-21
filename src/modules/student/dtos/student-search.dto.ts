import { IsEnum, IsOptional } from 'class-validator';
import { GenderType } from 'generated/prisma/enums';
import { SearchDto } from 'shared/base';

export class StudentSearchDto extends SearchDto {
  @IsOptional()
  @IsEnum(GenderType)
  gender?: GenderType;
}
