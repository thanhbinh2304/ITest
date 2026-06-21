import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class CreateDepartmentDto {
  @ApiProperty({
    example: 'Khoa Công nghệ Thông tin'
  })
  @IsString()
  @IsNotEmpty()
  name: string;
}
