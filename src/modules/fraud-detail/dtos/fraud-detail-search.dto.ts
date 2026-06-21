import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, IsUUID } from 'class-validator';
import { SearchDto } from 'shared/base';

export class FraudDetailSearchDto extends SearchDto {
  @ApiPropertyOptional({
    description: 'Filter by exam session ID',
    example: '8bf5c802-738d-4af5-91a8-9395678ef791'
  })
  @IsOptional()
  @IsUUID()
  examSessionId?: string;

  @ApiPropertyOptional({
    description: 'Filter by student code',
    example: ''
  })
  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  studentCode?: string;
}
