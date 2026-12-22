import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsUUID } from 'class-validator';

export class EnableRetakePermissionDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  @IsUUID()
  @IsNotEmpty()
  studentId: string;

  @ApiProperty({ example: '26A4041675' })
  @IsString()
  @IsNotEmpty()
  studentCode: string;

  @ApiProperty({ example: '3a3b2c1d-4e5f-6789-aaaa-bbbbccccdddd' })
  @IsUUID()
  @IsNotEmpty()
  examSessionId: string;
}
