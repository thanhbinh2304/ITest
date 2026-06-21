import { ApiProperty } from '@nestjs/swagger';
import { FraudType } from 'generated/prisma/enums';
import { IsEnum, IsNotEmpty } from 'class-validator';

export class ReportFraudDto {
  @ApiProperty({
    enum: FraudType,
    example: FraudType.TAB_SWITCHING
  })
  @IsEnum(FraudType)
  @IsNotEmpty()
  fraudType: FraudType;
}
