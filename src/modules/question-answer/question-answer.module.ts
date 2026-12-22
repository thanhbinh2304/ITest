import { Module } from '@nestjs/common';

import { QuestionAnswerService } from './services/question-answer.service';
import { QuestionAnswerController } from './controllers/question-answer.controller';
import { QuestionAnswerRepository } from './repositories/question-answer.repository';

@Module({
  controllers: [QuestionAnswerController],
  providers: [QuestionAnswerService, QuestionAnswerRepository],
  exports: [QuestionAnswerService]
})
export class QuestionAnswerModule {}
