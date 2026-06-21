import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FraudType } from 'generated/prisma/enums';

export class FraudDetailResponseDto {
  @ApiProperty({
    description: 'Fraud detail ID',
    example: '550e8400-e29b-41d4-a716-446655440010'
  })
  fraudDetailId: string;

  @ApiProperty({
    description: 'Exam attempt ID',
    example: '550e8400-e29b-41d4-a716-446655440000'
  })
  examAttemptId: string | null;

  @ApiProperty({
    description: 'Exam session ID',
    example: '550e8400-e29b-41d4-a716-446655440020'
  })
  examSessionId: string | null;

  @ApiProperty({
    description: 'Exam session code',
    example: 'ES20260001'
  })
  examSessionCode: string | null;

  @ApiProperty({
    description: 'Fraud type',
    enum: FraudType,
    example: FraudType.TAB_SWITCHING
  })
  fraudType: FraudType;

  @ApiProperty({
    description: 'Occurred time',
    example: '2026-03-14T01:30:00.000Z'
  })
  occurredAt: Date;

  @ApiPropertyOptional({
    description: 'Student full name',
    example: 'Nguyen Van A'
  })
  fullName: string | null;

  @ApiPropertyOptional({
    description: 'Student code',
    example: 'SV20260001'
  })
  studentCode: string | null;
}
