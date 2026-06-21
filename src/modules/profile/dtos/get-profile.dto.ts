import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { GenderType } from 'generated/prisma/enums';

export class GetProfileDto {
  @ApiProperty({ description: 'Profile ID', example: '481f52ca-51b3-4244-a285-eb3d6b3982fe' })
  profileId: string;

  @ApiPropertyOptional({ description: 'Full name', example: 'Nguyen Van A' })
  fullName: string | null;

  @ApiPropertyOptional({ description: 'Phone number', example: '0912345678' })
  phoneNumber: string | null;

  @ApiPropertyOptional({
    description: 'Date of birth',
    example: '2004-01-15T00:00:00.000Z'
  })
  dateOfBirth: Date | null;

  @ApiPropertyOptional({
    description: 'Avatar URL',
    example: 'https://example.com/avatar.jpg'
  })
  avatar: string | null;

  @ApiPropertyOptional({
    description: 'Gender',
    example: 'MALE',
    enum: GenderType
  })
  gender: GenderType | null;
}
