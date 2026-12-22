import { forwardRef, Module } from '@nestjs/common';
import { ExamSetModule } from 'modules/exam-set/exam-set.module';
import { RedisModule } from 'modules/redis/redis.module';
import { QuestionAnswerModule } from 'modules/question-answer/question-answer.module';
import { ExamModule } from 'modules/exam/exam.module';
import { QueueModule } from 'modules/queue/queue.module';
import { ExamAttemptModule } from 'modules/exam-attempt/exam-attempt.module';
import { ProfileModule } from 'modules/profile/profile.module';
import { ExamRegistrationModule } from 'modules/exam-registration/exam-registration.module';
import { FaceVerificationModule } from 'modules/face-verification/face-verification.module';
import { QuestionModule } from 'modules/question/question.module';
import { StudentAnswerModule } from 'modules/student-answer/student-answer.module';
import { StudentModule } from 'modules/student/student.module';
import { TeacherModule } from 'modules/teacher/teacher.module';
import { ExamDraftModule } from 'modules/exam-draft/exam-draft.module';

import { ExamSessionService } from './services/exam-session.service';
import { ExamSessionSseService } from './services/exam-session-sse.service';
import { ExamSessionController } from './controllers/exam-session.controller';
import { ExamSessionRepository } from './repositories/exam-session.repository';

@Module({
  imports: [
    ExamSetModule,
    forwardRef(() => ExamRegistrationModule),
    RedisModule,
    forwardRef(() => QuestionAnswerModule),
    forwardRef(() => ExamModule),
    ExamDraftModule,
    QueueModule,
    forwardRef(() => ExamAttemptModule),
    QuestionModule,
    StudentAnswerModule,
    StudentModule,
    TeacherModule,
    ProfileModule,
    FaceVerificationModule
  ],
  controllers: [ExamSessionController],
  providers: [ExamSessionService, ExamSessionSseService, ExamSessionRepository],
  exports: [ExamSessionSseService, ExamSessionService, ExamSessionRepository]
})
export class ExamSessionModule {}
