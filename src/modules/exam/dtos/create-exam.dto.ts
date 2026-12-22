import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsNotEmpty,
  IsString,
  IsObject,
  IsUUID,
  ValidateNested,
  IsArray,
  IsBoolean,
  IsOptional
} from 'class-validator';
import { QuestionAnswerItemDto } from 'modules/question-answer/dtos';

import { ParsedExamJson } from './parsed-question.dto';

export class CreateExamDto {
  @ApiProperty({
    example: 'Sample Exam Title',
    description: 'Title of the exam'
  })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiProperty({
    example: 'exams/exam-123-key',
    description: 'Object key for the exam file in storage'
  })
  @IsString()
  @IsNotEmpty()
  objectKey: string;

  @ApiProperty({
    example: {
      hasParts: false,
      parts: [
        {
          partIndex: 1,
          partTitle: 'DEFAULT',
          partDescription: null,
          questionType: 'multiple_choice',
          mediaPlaceholders: [],
          questionGroups: [
            {
              groupInstruction:
                'Mark the letter A, B, C, or D on your answer sheet to indicate the word whose underlined part differs from the other three in pronunciation in each of the following questions.',
              questionIndices: [1, 2],
              mediaPlaceholders: []
            },
            {
              groupInstruction:
                'Mark the letter A, B, C, or D on your answer sheet to indicate the word that differs from the other three in the position of stress in each of the following questions.',
              questionIndices: [3, 4],
              mediaPlaceholders: []
            }
          ]
        }
      ]
    },
    description: 'Parsed JSON content of the exam'
  })
  @IsObject()
  @IsNotEmpty()
  parsedJson: ParsedExamJson;

  @ApiProperty({
    example: '481f52ca-51b3-4244-a285-eb3d6b3982fe',
    description: 'ID of the exam set this exam belongs to'
  })
  @IsUUID()
  @IsNotEmpty()
  examSetId: string;

  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  examCodes: string[];

  @ApiProperty({
    example: [
      { questionNumber: 1, correctAnswer: ['A'], points: 1 },
      { questionNumber: 2, correctAnswer: ['A', 'C'], points: 1 }
    ],
    description: 'Array of question answers'
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => QuestionAnswerItemDto)
  answers: QuestionAnswerItemDto[];

  @IsBoolean()
  @IsOptional()
  hasEssay: boolean;
}
