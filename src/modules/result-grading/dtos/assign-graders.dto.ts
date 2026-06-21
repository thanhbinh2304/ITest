import { ApiProperty } from '@nestjs/swagger';
import { ResultGradingRole } from 'generated/prisma/enums';
import { ArrayMinSize, IsArray, IsEnum, IsNotEmpty, IsString, IsUUID } from 'class-validator';

export class AssignGradersDto {
  @ApiProperty({
    description: 'Mã ca thi cần phân công chấm',
    example: 'SESSION_001',
    type: String
  })
  @IsString()
  @IsNotEmpty()
  examSessionCode: string;

  @ApiProperty({
    description: 'Danh sách teacherId được phân công',
    type: [String],
    example: ['550e8400-e29b-41d4-a716-446655440000', '550e8400-e29b-41d4-a716-446655440001']
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID(undefined, { each: true })
  teacherIds: string[];

  @ApiProperty({
    description: 'Vai trò người chấm',
    enum: ResultGradingRole,
    example: ResultGradingRole.REVIEWER
  })
  @IsEnum(ResultGradingRole)
  @IsNotEmpty()
  role: ResultGradingRole;
}
