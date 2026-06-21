import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AccountStatusType, AccountType } from 'generated/prisma/enums';

export class AccountResponseDto {
  @ApiProperty({ description: 'Account ID', example: '550e8400-e29b-41d4-a716-446655440000' })
  accountId: string;

  @ApiProperty({ description: 'Username', example: 'admin' })
  username: string;

  @ApiProperty({ description: 'Account type', example: 'LOCAL', enum: AccountType })
  type: AccountType;

  @ApiPropertyOptional({ description: 'Email', example: 'admin@example.com' })
  email: string | null;

  @ApiProperty({ description: 'Account status', example: 'ACTIVE', enum: AccountStatusType })
  status: AccountStatusType;

  @ApiProperty({ description: 'Role name', example: 'ADMIN' })
  roleName: string;
}
