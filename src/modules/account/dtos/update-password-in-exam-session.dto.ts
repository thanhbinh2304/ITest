import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

import { UpdatePasswordDto } from './update-password.dto';

export class UpdatePasswordInExamSessionDto extends UpdatePasswordDto {
  @ApiProperty({
    example: '8f3adf6c-1c97-4f51-a909-91e1d6d7242a',
    description: 'Account ID cua thi sinh can duoc cap nhat mat khau'
  })
  @IsUUID()
  studentAccountId: string;
}
