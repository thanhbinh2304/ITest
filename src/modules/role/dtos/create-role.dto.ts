import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateRoleDto {
  @ApiProperty({
    example: 'STUDENT'
  })
  @IsString()
  @IsNotEmpty()
  @Transform(({ value }) => value?.toUpperCase())
  roleName: string;

  @ApiProperty({
    example: 'Vai trò sinh viên'
  })
  @IsString()
  @IsOptional()
  description?: string;
}
