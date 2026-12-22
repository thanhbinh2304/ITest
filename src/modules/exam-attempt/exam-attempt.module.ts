import { forwardRef, Module } from '@nestjs/common';
import { ExamRegistrationModule } from 'modules/exam-registration/exam-registration.module';
import { RedisModule } from 'modules/redis/redis.module';
import { StudentAnswerModule } from 'modules/student-answer/student-answer.module';
import { QuestionModule } from 'modules/question/question.module';
import { QuestionAnswerModule } from 'modules/question-answer/question-answer.module';
import { ExamSessionModule } from 'modules/exam-session/exam-session.module';
import { QueueModule } from 'modules/queue/queue.module';
import { ExamModule } from 'modules/exam/exam.module';
import { ProfileModule } from 'modules/profile/profile.module';
import { FaceVerificationModule } from 'modules/face-verification/face-verification.module';
import { FraudDetailModule } from 'modules/fraud-detail/fraud-detail.module';
import { ExamDraftModule } from 'modules/exam-draft/exam-draft.module';

import { ExamAttemptService } from './services/exam-attempt.service';
import { ExamAttemptController } from './controllers/exam-attempt.controller';
import { ExamAttemptRepository } from './repositories/exam-attempt.repository';

@Module({
  imports: [
    forwardRef(() => ExamRegistrationModule),
    forwardRef(() => ExamSessionModule),
    ExamModule,
    ExamDraftModule,
    RedisModule,
    StudentAnswerModule,
    QuestionModule,
    QuestionAnswerModule,
    FaceVerificationModule,
    FraudDetailModule,
    ProfileModule,
    QueueModule
  ],
  controllers: [ExamAttemptController],
  providers: [ExamAttemptService, ExamAttemptRepository],
  exports: [ExamAttemptService]
})
export class ExamAttemptModule {}
