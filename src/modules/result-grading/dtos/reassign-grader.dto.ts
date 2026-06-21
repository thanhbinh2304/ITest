import { ApiProperty } from '@nestjs/swagger';
import { ResultGradingRole } from 'generated/prisma/enums';
import { IsEnum, IsNotEmpty, IsString, IsUUID } from 'class-validator';

export class ReassignGraderDto {
  @ApiProperty({
    description: 'Mã ca thi cần đổi người chấm',
    example: 'SESSION_001',
    type: String
  })
  @IsString()
  @IsNotEmpty()
  examSessionCode: string;

  @ApiProperty({
    description: 'Teacher hiện tại đang được phân công',
    example: '550e8400-e29b-41d4-a716-446655440000',
    type: String
  })
  @IsUUID()
  @IsNotEmpty()
  oldTeacherId: string;

  @ApiProperty({
    description: 'Teacher mới cần đổi sang',
    example: '550e8400-e29b-41d4-a716-446655440001',
    type: String
  })
  @IsUUID()
  @IsNotEmpty()
  newTeacherId: string;

  @ApiProperty({
    description: 'Vai trò người chấm cần đổi',
    enum: ResultGradingRole,
    example: ResultGradingRole.REVIEWER
  })
  @IsEnum(ResultGradingRole)
  @IsNotEmpty()
  role: ResultGradingRole;
}
