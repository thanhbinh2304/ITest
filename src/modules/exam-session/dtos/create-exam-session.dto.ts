import { ApiProperty } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Min
} from 'class-validator';

export class CreateExamSessionDto {
  @ApiProperty({
    description: 'Exam session code (unique)',
    example: 'ES001'
  })
  @IsString()
  @IsNotEmpty()
  examSessionCode: string;

  @ApiProperty({
    description: 'Exam set ID',
    example: '550e8400-e29b-41d4-a716-446655440000'
  })
  @IsUUID()
  @IsNotEmpty()
  examSetId: string;

  @ApiProperty({
    description: 'Exam session date (ISO 8601 format)',
    example: '2026-02-15T10:00:00Z'
  })
  @IsDateString()
  @IsNotEmpty()
  date: string;

  @ApiProperty({
    description: 'Exam room/location',
    example: 'Room 101'
  })
  @IsString()
  @IsNotEmpty()
  room: string;

  @ApiProperty({
    description: 'Exam duration in minutes',
    example: 120,
    minimum: 1
  })
  @IsInt()
  @Min(1)
  duration: number;

  @ApiProperty({
    description: 'Whether camera is required',
    example: true
  })
  @IsBoolean()
  isCameraRequired: boolean;

  @IsOptional()
  @IsArray()
  @IsUUID(4, { each: true })
  teacherIds?: string[];
}
