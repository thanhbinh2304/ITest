import { forwardRef, Module } from '@nestjs/common';
import { GeminiModule } from 'modules/gemini/gemini.module';
import { ExamSetModule } from 'modules/exam-set/exam-set.module';
import { QuestionAnswerModule } from 'modules/question-answer/question-answer.module';
import { StorageModule } from 'modules/storage/storage.module';
import { AccountModule } from 'modules/account/account.module';

import { ExamService } from './services/exam.service';
import { ExamController } from './controllers/exam.controller';
import { ExamRepository } from './repositories/exam.repository';

@Module({
  imports: [GeminiModule, ExamSetModule, QuestionAnswerModule, StorageModule, forwardRef(() => AccountModule)],
  controllers: [ExamController],
  providers: [ExamService, ExamRepository],
  exports: [ExamService]
})
export class ExamModule {}
