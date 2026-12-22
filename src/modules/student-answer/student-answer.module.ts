import { Module } from '@nestjs/common';

import { StudentAnswerService } from './services/student-answer.service';
import { StudentAnswerController } from './controllers/student-answer.controller';
import { StudentAnswerRepository } from './repositories/student-answer.repository';

@Module({
  controllers: [StudentAnswerController],
  providers: [StudentAnswerService, StudentAnswerRepository],
  exports: [StudentAnswerService]
})
export class StudentAnswerModule {}
