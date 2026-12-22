import { ApiProperty } from '@nestjs/swagger';
import { IsArray } from 'class-validator';

export class SubmitExamDto {
  @ApiProperty({
    type: [Object],
    example: [
      { questionId: 'd2f7342f-713e-4b00-9e31-5e9ea8c1f47b', answer: 'A' },
      { questionId: '6abaf5f1-79d4-4021-b302-97711f325110', answer: ['B', 'D'] }
    ]
  })
  @IsArray()
  answers: Array<Record<string, unknown>>;
}
