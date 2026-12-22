import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsDateString, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateExamRegistrationDto {
  @ApiProperty({
    example: 'SV25001'
  })
  @IsString()
  @IsNotEmpty()
  studentCode: string;

  @ApiProperty({
    example: 'Nguyen Van A'
  })
  @IsString()
  @IsNotEmpty()
  fullName: string;

  @ApiPropertyOptional({
    example: '2004-01-25'
  })
  @Transform(({ value }) => value || undefined) // "" từ file Excel = không có ngày sinh
  @IsOptional()
  @IsDateString({ strict: true })
  dateOfBirth?: string;

  @ApiProperty({
    example: '25.01'
  })
  @IsString()
  @IsNotEmpty()
  candidateNumber: string;
}
