import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsUUID } from 'class-validator';

export class CreateExamSetDto {
  @ApiProperty({
    example: 'KT2_NLSUD_K26_1'
  })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({
    example: '3a3b2c1d-4e5f-6789-aaaa-bbbbccccdddd'
  })
  @IsUUID()
  @IsNotEmpty()
  courseId: string;
}
