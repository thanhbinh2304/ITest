import { ApiProperty } from '@nestjs/swagger';
import { ProctoringHandleType } from 'generated/prisma/enums';
import { Transform } from 'class-transformer';
import { IsEnum, IsNotEmpty, IsString, IsUUID } from 'class-validator';

export class CreateExamSessionHandlingDto {
  @ApiProperty({
    description: 'Student ID',
    example: '550e8400-e29b-41d4-a716-446655440001'
  })
  @IsUUID()
  @IsNotEmpty()
  studentId: string;

  @ApiProperty({
    description: 'Exam session ID',
    example: '550e8400-e29b-41d4-a716-446655440002'
  })
  @IsUUID()
  @IsNotEmpty()
  examSessionId: string;

  @ApiProperty({
    description: 'Handling reason',
    example: 'Candidate changed device during the session.'
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  reason: string;

  @ApiProperty({
    enum: ProctoringHandleType,
    example: ProctoringHandleType.SUSPENSION
  })
  @IsEnum(ProctoringHandleType)
  @IsNotEmpty()
  type: ProctoringHandleType;
}
