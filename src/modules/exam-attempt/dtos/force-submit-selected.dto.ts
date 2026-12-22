import { ApiProperty } from '@nestjs/swagger';
import { ArrayMinSize, IsArray, IsNotEmpty, IsUUID } from 'class-validator';

export class ForceSubmitSelectedDto {
  @ApiProperty({
    description: 'Danh sách ID thí sinh cần thu bài',
    type: [String],
    example: ['f7d0b8ab-7403-4f8f-b2c4-e2e02ac4bd0a', '6f2e57b0-e7d9-4b89-9328-a6d9f2b6d8b9']
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('4', { each: true })
  @IsNotEmpty({ each: true })
  studentIds: string[];

  @ApiProperty({
    description: 'Danh sách mã thí sinh cần thu bài',
    type: [String],
    example: ['26A4041675', '26A4041676']
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsNotEmpty({ each: true })
  studentCodes: string[];
}
