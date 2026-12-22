import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsNotEmpty, IsString } from 'class-validator';

export class AccessStateDto {
  @ApiProperty({
    description: 'Mở hoặc khóa quyền vào thi',
    example: true,
    type: Boolean
  })
  @Transform(({ value }) => {
    if (typeof value === 'boolean') return value;
    if (typeof value === 'string') {
      const normalized = value.trim().toLowerCase();
      if (normalized === 'true') return true;
      if (normalized === 'false') return false;
    }
    return value;
  })
  @IsBoolean()
  @IsNotEmpty()
  isAccessGranted: boolean;
}

export class StudentAccessStateDto extends AccessStateDto {
  @ApiProperty({
    description: 'Mã sinh viên',
    example: 'SV001',
    type: String
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  studentCode: string;
}
