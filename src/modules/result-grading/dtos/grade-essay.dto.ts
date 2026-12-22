import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateNested
} from 'class-validator';

export class EssayScoreDetailItemDto {
  @ApiProperty({
    description: 'ID câu hỏi tự luận',
    example: 'e24a34dd-4fd4-4453-8658-280c6a64f114',
    type: String
  })
  @IsUUID()
  questionId: string;

  @ApiProperty({
    description: 'Điểm chấm cho câu tự luận',
    example: 1.5,
    type: Number
  })
  @Type(() => Number)
  @Transform(({ value }) => Number(value))
  @IsNumber()
  @Min(0)
  score: number;

  @ApiPropertyOptional({
    description: 'Nhận xét cho câu tự luận',
    example: 'Lập luận ổn, thiếu ví dụ',
    type: String
  })
  @IsOptional()
  @IsString()
  comment?: string;
}

export class GradeEssayDto {
  @ApiProperty({
    description: 'ID bản ghi phân công chấm (result_grading)',
    example: '9f1a53fd-4e29-4cb5-a8c0-b7f2e31a9a56',
    type: String
  })
  @IsUUID()
  @IsNotEmpty()
  resultGradingId: string;

  @ApiProperty({
    description: 'Chi tiết điểm theo từng câu tự luận',
    type: [EssayScoreDetailItemDto],
    example: [
      {
        questionId: 'e24a34dd-4fd4-4453-8658-280c6a64f114',
        score: 1.5,
        comment: 'Lập luận ổn, thiếu ví dụ'
      }
    ]
  })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => EssayScoreDetailItemDto)
  scoreDetail: EssayScoreDetailItemDto[];

  @ApiProperty({
    description: 'Tổng điểm tự luận',
    example: 8.5,
    type: Number
  })
  @Type(() => Number)
  @Transform(({ value }) => Number(value))
  @IsNumber()
  @Min(0)
  totalScore: number;

  @ApiPropertyOptional({
    description: 'Nhận xét tổng quan',
    example: 'Bài làm tốt, cần cải thiện phần kết luận',
    type: String
  })
  @IsOptional()
  @IsString()
  comment?: string;
}
