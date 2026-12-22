import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class UpdatePasswordDto {
  @ApiProperty({
    example: 'dangquangtu'
  })
  @IsString()
  @IsNotEmpty()
  @Transform(({ value }) => value?.trim?.() ?? value)
  @MinLength(5, { message: 'Password phải lớn hơn 5 kí tự' })
  @MaxLength(30, { message: 'Password không được quá 30 kí tự' })
  password: string;

  @ApiProperty({
    example: 'dangquangtu'
  })
  @IsString()
  @IsNotEmpty()
  @Transform(({ value }) => value?.trim?.() ?? value)
  @MinLength(5, { message: 'PasswordConfirm phải lớn hơn 5 kí tự' })
  @MaxLength(30, { message: 'PasswordConfirm không được quá 30 kí tự' })
  passwordConfirm: string;
}
