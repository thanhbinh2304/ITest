import { Controller } from '@nestjs/common';

import { QuestionAnswerService } from '../services/question-answer.service';

@Controller('question-answers')
export class QuestionAnswerController {
  constructor(private readonly questionAnswerService: QuestionAnswerService) {}
}
