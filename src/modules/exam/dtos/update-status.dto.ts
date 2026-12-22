import { IsEnum, IsNotEmpty } from 'class-validator';
import { ExamStatus } from 'generated/prisma/enums';

export class UpdateStatusDto {
  @IsEnum(ExamStatus)
  @IsNotEmpty()
  status: ExamStatus;
}
