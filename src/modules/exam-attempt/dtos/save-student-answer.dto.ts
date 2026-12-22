import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsUUID } from 'class-validator';

export class SaveStudentAnswerDto {
  @ApiProperty({
    example: '2b3f4f1e-6f60-4f35-9a5f-2c2e5d9a1b1a',
    description: 'Student ID'
  })
  @IsUUID()
  @IsNotEmpty()
  studentId: string;

  @ApiProperty({
    example: 'SV25001',
    description: 'Student code'
  })
  @IsString()
  @IsNotEmpty()
  studentCode: string;
}
