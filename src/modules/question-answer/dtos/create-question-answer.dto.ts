import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { Transform } from 'class-transformer';
import { IsArray, IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

export class QuestionAnswerItemDto {
  @ApiProperty({ example: 1 })
  @IsNotEmpty()
  questionNumber: number;

  @ApiProperty({ example: ['A', 'C'] })
  @Transform(({ value }) => {
    if (value === undefined || value === null) return [''];
    return Array.isArray(value) ? value : [value];
  })
  @IsArray()
  @IsString({ each: true })
  correctAnswer: string[] = [''];

  @ApiProperty({ example: 1 })
  @IsNotEmpty()
  points: number;

  @IsNumber()
  @Type(() => Number)
  @IsOptional()
  partIndex?: number;
}
