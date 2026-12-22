import { IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

import { UpdatePasswordDto } from './update-password.dto';

export class ChangePasswordDto extends UpdatePasswordDto {
  @ApiProperty({
    example: 'dangquangtu'
  })
  @IsString()
  @IsNotEmpty()
  oldPassword: string;
}
