import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsDateString, IsEnum } from 'class-validator';
import { GenderType } from 'generated/prisma/enums';

export class UpdateProfileDto {
  @ApiPropertyOptional({
    description: 'Full name',
    example: 'Nguyen Van A'
  })
  @IsString()
  @IsOptional()
  fullName?: string;

  @ApiPropertyOptional({
    description: 'Phone number',
    example: '0334599999'
  })
  @IsString()
  @IsOptional()
  phoneNumber?: string;

  @ApiPropertyOptional({
    description: 'Date of birth (ISO 8601 format)',
    example: '2004-01-15T00:00:00Z'
  })
  @IsDateString()
  @IsOptional()
  dateOfBirth?: string;

  @ApiPropertyOptional({
    description: 'Gender',
    example: 'MALE',
    enum: GenderType
  })
  @IsEnum(GenderType)
  @IsOptional()
  gender?: GenderType;

  @ApiPropertyOptional({
    description: 'Avatar URL',
    example: 'https://example.com/avatar.jpg'
  })
  @IsString()
  @IsOptional()
  avatar?: string;

  @ApiPropertyOptional({
    description: 'Public Id',
    example: ''
  })
  @IsString()
  @IsOptional()
  publicId?: string;

  @ApiPropertyOptional({
    description: 'Face embedding data (JSON) - auto-extracted from avatar',
    example: null
  })
  @IsOptional()
  faceEmbedding?: any;
}
