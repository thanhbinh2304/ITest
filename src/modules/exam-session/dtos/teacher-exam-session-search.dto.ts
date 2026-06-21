import { IsString } from 'class-validator';

import { ExamSessionSearchDto } from './exam-session-search.dto';

export class TeacherExamSessionSearchDto extends ExamSessionSearchDto {
  @IsString()
  declare courseId: string;
}
