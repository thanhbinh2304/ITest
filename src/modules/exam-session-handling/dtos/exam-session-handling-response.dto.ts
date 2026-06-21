import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ProctoringHandleType } from 'generated/prisma/enums';

export class ExamSessionHandlingResponseDto {
  @ApiProperty({
    description: 'Exam session handling ID',
    example: '550e8400-e29b-41d4-a716-446655440111'
  })
  examSessionHandlingId: string;

  @ApiProperty({
    description: 'Handling reason',
    example: 'Candidate changed device during the session.'
  })
  reason: string;

  @ApiProperty({
    description: 'Student ID',
    example: '550e8400-e29b-41d4-a716-446655440001'
  })
  studentId: string;

  @ApiPropertyOptional({
    description: 'Student code',
    example: 'SV20260001'
  })
  studentCode: string | null;

  @ApiProperty({
    description: 'Exam session ID',
    example: '550e8400-e29b-41d4-a716-446655440002'
  })
  examSessionId: string;

  @ApiPropertyOptional({
    description: 'Exam session code',
    example: 'ES20260001'
  })
  examSessionCode: string | null;

  @ApiProperty({
    description: 'Teacher account ID who created this handling (createdBy)',
    example: '550e8400-e29b-41d4-a716-446655440099'
  })
  teacherId: string;

  @ApiPropertyOptional({
    description: 'Teacher full name',
    example: 'Nguyen Van A'
  })
  teacherName: string | null;

  @ApiProperty({
    description: 'Created at timestamp',
    example: '2026-03-18T10:20:30.000Z'
  })
  createdAt: Date;

  @ApiProperty({
    description: 'Handling type',
    enum: ProctoringHandleType,
    example: ProctoringHandleType.SUSPENSION
  })
  type: ProctoringHandleType;
}
