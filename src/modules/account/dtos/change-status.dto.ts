import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty } from 'class-validator';
import { AccountStatusType } from 'generated/prisma/enums';

export class ChangeAccountStatusDto {
  @ApiProperty({
    enum: AccountStatusType,
    example: AccountStatusType.ACTIVE,
    description: 'Trạng thái tài khoản (ACTIVE hoặc INACTIVE)'
  })
  @IsEnum(AccountStatusType)
  @IsNotEmpty()
  status: AccountStatusType;
}
