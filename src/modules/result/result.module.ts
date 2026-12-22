import { Module } from '@nestjs/common';
import { StudentAnswerModule } from 'modules/student-answer/student-answer.module';

import { ResultService } from './services/result.service';
import { ResultController } from './controllers/result.controller';
import { ResultRepository } from './repositories/result.repository';

@Module({
  imports: [StudentAnswerModule],
  controllers: [ResultController],
  providers: [ResultService, ResultRepository]
})
export class ResultModule {}
