import { Module } from '@nestjs/common';
import { PartModule } from 'modules/part/part.module';

import { QuestionService } from './services/question.service';
import { QuestionController } from './controllers/question.controller';
import { QuestionRepository } from './repositories/question.repository';

@Module({
  imports: [PartModule],
  controllers: [QuestionController],
  providers: [QuestionService, QuestionRepository],
  exports: [QuestionService]
})
export class QuestionModule {}
