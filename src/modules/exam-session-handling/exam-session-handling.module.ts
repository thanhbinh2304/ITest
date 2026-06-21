import { Module } from '@nestjs/common';
import { ExamSessionModule } from 'modules/exam-session/exam-session.module';
import { ExamSessionTeacherModule } from 'modules/exam-session-teacher/exam-session-teacher.module';
import { ExamAttemptModule } from 'modules/exam-attempt/exam-attempt.module';

import { ExamSessionHandlingService } from './services/exam-session-handling.service';
import { ExamSessionHandlingController } from './controllers/exam-session-handling.controller';
import { ExamSessionHandlingRepository } from './repositories/exam-session-handling.repository';

@Module({
  imports: [ExamSessionModule, ExamSessionTeacherModule, ExamAttemptModule],
  controllers: [ExamSessionHandlingController],
  providers: [ExamSessionHandlingService, ExamSessionHandlingRepository]
})
export class ExamSessionHandlingModule {}
