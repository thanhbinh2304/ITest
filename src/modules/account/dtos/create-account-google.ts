import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

export class CreateUserGoogleDto {
  @IsNotEmpty()
  @IsString()
  googleId: string;

  @IsEmail()
  email: string;

  @IsNotEmpty()
  @IsString()
  username: string;
}
