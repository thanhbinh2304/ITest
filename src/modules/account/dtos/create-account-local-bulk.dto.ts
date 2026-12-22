import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsNotEmpty, IsString, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { LoginLocalDto } from 'modules/auth/dtos';

export class CreateAccountLocalItemDto extends LoginLocalDto {
  @ApiProperty({
    description: 'studentCode or teacherCode',
    example: '26A4041675'
  })
  @IsString()
  @IsNotEmpty()
  code: string;
}

export class CreateAccountLocalBulkDto {
  @ApiProperty({
    example: 'STUDENT'
  })
  @IsString()
  @IsNotEmpty()
  roleName: string;

  @ApiProperty({ type: [CreateAccountLocalItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateAccountLocalItemDto)
  accounts: CreateAccountLocalItemDto[];
}
