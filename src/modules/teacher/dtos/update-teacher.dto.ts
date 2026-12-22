import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

export class UpdateTeacherDto {
  @ApiPropertyOptional({
    example: '3a3b2c1d-4e5f-6789-aaaa-bbbbccccdddd'
  })
  @IsUUID()
  @IsOptional()
  departmentId?: string;
}
