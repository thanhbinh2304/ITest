import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsUUID } from 'class-validator';

export class CreateCourseDto {
  @ApiProperty({
    example: 'Tiếng Anh 1'
  })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({
    example: '3a3b2c1d-4e5f-6789-aaaa-bbbbccccdddd'
  })
  @IsUUID()
  @IsNotEmpty()
  departmentId: string;
}
