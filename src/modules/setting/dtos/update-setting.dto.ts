import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class UpdateSettingDto {
  @ApiProperty({
    example: 'https://cdn.example.com/settings/logo/logo.png',
    required: false
  })
  @IsString()
  @IsOptional()
  logo?: string;

  @ApiProperty({
    example: 'https://cdn.example.com/settings/background/bg.jpg',
    required: false
  })
  @IsString()
  @IsOptional()
  backgroundImage?: string;

  @ApiProperty({
    example: 'https://cdn.example.com/settings/audio/test.mp3',
    required: false
  })
  @IsString()
  @IsOptional()
  audioTest?: string;
}
