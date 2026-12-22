import { ApiProperty } from '@nestjs/swagger';
import { IsUUID, IsNotEmpty, IsArray } from 'class-validator';

export class CreateTeacherCourseDto {
  @ApiProperty({
    example: '3a3b2c1d-4e5f-6789-aaaa-bbbbccccdddd'
  })
  @IsUUID()
  @IsNotEmpty()
  teacherId: string;

  @ApiProperty({
    example: ['3a3b2c1d-4e5f-6789-aaaa-bbbbccccdddd', '4b4c2d1d-4e5f-6789-aaaa-bbbbccccdddd'],
    description: 'List of course IDs to assign to the teacher'
  })
  @IsArray()
  @IsUUID('all', { each: true })
  @IsNotEmpty()
  courseIds: string[];
}
