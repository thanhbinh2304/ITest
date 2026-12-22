import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

export class SignedUrlDto {
  @ApiProperty({ example: 'exam-image/87a5e436-fbf0-4b23-b005-5dbf528295e1.pdf' })
  @IsString()
  @IsNotEmpty()
  filePath: string;

  @ApiProperty({ example: 'exams' })
  @IsString()
  @IsNotEmpty()
  bucket: string;

  @IsNumber()
  @Type(() => Number)
  @IsOptional()
  expiresIn?: number;
}
