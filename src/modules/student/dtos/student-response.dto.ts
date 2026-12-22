import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { GenderType } from 'generated/prisma/enums';

export class StudentResponseDto {
  @ApiProperty({
    description: 'Student ID',
    example: '550e8400-e29b-41d4-a716-446655440000'
  })
  studentId: string;

  @ApiProperty({
    description: 'Account ID',
    example: '550e8400-e29b-41d4-a716-446655440001'
  })
  accountId: string;

  @ApiProperty({
    description: 'Student code',
    example: 'SV20260001'
  })
  studentCode: string;

  @ApiPropertyOptional({
    description: 'Full name',
    example: 'Nguyen Van A'
  })
  fullName?: string;

  @ApiPropertyOptional({
    description: 'Date of birth',
    example: '2004-01-15T00:00:00Z'
  })
  dateOfBirth?: string;

  @ApiPropertyOptional({
    description: 'Gender',
    example: 'MALE',
    enum: GenderType
  })
  gender?: GenderType;

  @ApiPropertyOptional({
    description: 'Avatar URL',
    example: 'https://example.com/avatar.jpg'
  })
  avatar?: string;

  @ApiPropertyOptional({
    description: 'Face embedding data (JSON)',
    example: null
  })
  faceEmbedding?: any;

  @ApiPropertyOptional({
    description: 'Bio/Biography',
    example: 'Second year student'
  })
  bio?: string;

  @ApiProperty({
    description: 'Created at',
    example: '2026-01-29T10:00:00Z'
  })
  createdAt: string;

  @ApiProperty({
    description: 'Updated at',
    example: '2026-01-29T10:00:00Z'
  })
  updatedAt: string;

  @ApiPropertyOptional({
    description: 'Deleted at (soft delete)',
    example: null
  })
  deletedAt?: string;
}
