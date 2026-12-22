import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';
import { LoginLocalDto } from 'modules/auth/dtos';

export class CreateAccountLocalDto extends LoginLocalDto {
  @ApiProperty({
    example: 'STUDENT'
  })
  @IsString()
  @IsNotEmpty()
  roleName: string;

  @ApiProperty({
    description: 'studentCode or teacherCode',
    example: '26A4041675'
  })
  @IsString()
  code: string;
}
