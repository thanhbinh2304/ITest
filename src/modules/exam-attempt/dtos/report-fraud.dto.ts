import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FraudType } from 'generated/prisma/enums';
import { IsEnum, IsISO8601, IsNotEmpty, IsOptional } from 'class-validator';

export class ReportFraudDto {
  @ApiProperty({
    enum: FraudType,
    example: FraudType.TAB_SWITCHING
  })
  @IsEnum(FraudType)
  @IsNotEmpty()
  fraudType: FraudType;

  @ApiPropertyOptional({
    description: 'Thời điểm phát hiện vi phạm phía giao diện (ISO 8601); bỏ trống thì dùng giờ máy chủ',
    example: '2026-03-14T01:30:00.000Z'
  })
  @IsOptional()
  @IsISO8601()
  occurredAt?: string;
}
