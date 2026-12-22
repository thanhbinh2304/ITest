import { ApiProperty } from '@nestjs/swagger';
import { FraudType } from 'generated/prisma/enums';
import { IsDateString, IsEnum, IsNotEmpty, IsUUID } from 'class-validator';

export class CreateFraudDetailDto {
  @ApiProperty({
    description: 'Exam attempt ID',
    example: '550e8400-e29b-41d4-a716-446655440000'
  })
  @IsUUID()
  @IsNotEmpty()
  examAttemptId: string;

  @ApiProperty({
    enum: FraudType,
    example: FraudType.TAB_SWITCHING,
    required: true
  })
  @IsEnum(FraudType)
  @IsNotEmpty()
  fraudType: FraudType;

  @ApiProperty({
    description: 'Occurred time',
    example: '2026-03-14T01:30:00.000Z'
  })
  @IsDateString()
  @IsNotEmpty()
  occurredAt: string;
}
