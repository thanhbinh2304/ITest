import { IsNotEmpty, IsString, IsUUID } from 'class-validator';

export class CreateExamAttemptDto {
  @IsUUID()
  @IsNotEmpty()
  studentId: string;

  @IsUUID()
  @IsNotEmpty()
  examId: string;

  @IsString()
  @IsNotEmpty()
  examSessionId: string;

  @IsString()
  @IsNotEmpty()
  ip: string;

  @IsString()
  @IsNotEmpty()
  examCode: string;
}
