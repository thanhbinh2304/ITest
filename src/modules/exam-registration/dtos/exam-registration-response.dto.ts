import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ExamRegistrationStatusType } from 'generated/prisma/enums';

export class ExamRegistrationResponseDto {
  @ApiProperty({ description: 'Candidate number', example: '001' })
  candidateNumber: string;

  @ApiProperty({
    description: 'Registration status',
    example: 'REGISTERED',
    enum: ExamRegistrationStatusType
  })
  status: ExamRegistrationStatusType;

  @ApiPropertyOptional({ description: 'Full name', example: 'Nguyen Van A' })
  fullName: string | null;

  @ApiPropertyOptional({ description: 'Date of birth', example: '2004-01-15T00:00:00.000Z' })
  dateOfBirth: Date | null;

  @ApiProperty({ description: 'Student code', example: 'SV20260001' })
  studentCode: string;
}
