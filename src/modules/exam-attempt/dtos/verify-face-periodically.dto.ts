import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDate, IsNotEmpty, IsUUID } from 'class-validator';

export class VerifyFacePeriodicallyDto {
  @ApiProperty({
    description: 'Exam attempt ID',
    example: '550e8400-e29b-41d4-a716-446655440000'
  })
  @IsUUID()
  @IsNotEmpty()
  examAttemptId: string;

  @ApiProperty({
    description: 'Occurred time',
    example: '2026-03-14T01:30:00.000Z'
  })
  @IsDate()
  @Type(() => Date) // ← transform ISO string → Date
  @IsNotEmpty()
  occurredAt: Date;
}
