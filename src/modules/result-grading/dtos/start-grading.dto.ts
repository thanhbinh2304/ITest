import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsUUID } from 'class-validator';

export class StartGradingDto {
  @ApiProperty({
    description: 'ID phân công chấm cần bắt đầu chấm',
    example: '9f1a53fd-4e29-4cb5-a8c0-b7f2e31a9a56',
    type: String
  })
  @IsUUID()
  @IsNotEmpty()
  resultGradingId: string;
}
