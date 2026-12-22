import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsUUID } from 'class-validator';

export class SaveDraftDto {
  @ApiProperty({
    example: '8f3adf6c-1c97-4f51-a909-91e1d6d7242a'
  })
  @IsUUID()
  examSessionId: string;

  @ApiProperty({
    type: [Object],
    example: [
      { questionId: 'd2f7342f-713e-4b00-9e31-5e9ea8c1f47b', answer: 'A' },
      { questionId: '6abaf5f1-79d4-4021-b302-97711f325110', answer: ['A', 'C'] }
    ],
    description: 'Only changed answers are sent by client (delta payload). Each item must include questionId.'
  })
  @IsArray()
  changes: Array<Record<string, unknown>>;
}
