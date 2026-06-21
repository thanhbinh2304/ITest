import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';
import { ProctoringHandleType } from 'generated/prisma/enums';
import { SearchDto } from 'shared/base';

export class ExamSessionHandlingSearchDto extends SearchDto {
  @ApiPropertyOptional({
    description: 'Filter by exam session ID',
    example: '8bf5c802-738d-4af5-91a8-9395678ef791'
  })
  @IsOptional()
  @IsUUID()
  examSessionId?: string;

  @ApiPropertyOptional({
    description: 'Filter by student code',
    example: 'SV20260001'
  })
  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  studentCode?: string;

  @ApiPropertyOptional({
    description: 'Filter by handling type',
    enum: ProctoringHandleType,
    example: ProctoringHandleType.SUSPENSION
  })
  @IsOptional()
  @IsEnum(ProctoringHandleType)
  type?: ProctoringHandleType;
}
