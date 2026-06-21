import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsNotEmpty, IsString } from 'class-validator';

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

  @ApiProperty({
    example: '2004-01-25'
  })
  @IsDateString()
  @IsNotEmpty()
  dateOfBirth: string;

  @ApiProperty({
    example: '25.01'
  })
  @IsString()
  @IsNotEmpty()
  candidateNumber: string;
}
