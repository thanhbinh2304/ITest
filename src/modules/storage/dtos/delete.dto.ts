import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class DeleteDto {
  @ApiProperty({ example: 'exam-image/87a5e436-fbf0-4b23-b005-5dbf528295e1.pdf' })
  @IsString()
  @IsNotEmpty()
  filePath: string;
}
