import { Controller } from '@nestjs/common';

import { StudentAnswerService } from '../services/student-answer.service';

@Controller('student-answers')
export class StudentAnswerController {
  constructor(private readonly studentAnswerService: StudentAnswerService) {}
}
