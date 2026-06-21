import { Module } from '@nestjs/common';
import { ExamAttemptModule } from 'modules/exam-attempt/exam-attempt.module';
import { ExamSessionModule } from 'modules/exam-session/exam-session.module';
import { FaceVerificationModule } from 'modules/face-verification/face-verification.module';
import { FraudDetailModule } from 'modules/fraud-detail/fraud-detail.module';
import { ProfileModule } from 'modules/profile/profile.module';
import { QueueModule } from 'modules/queue/queue.module';

@Module({
  imports: [
    QueueModule,
    ProfileModule,
    FaceVerificationModule,
    ExamSessionModule,
    FraudDetailModule,
    ExamAttemptModule
  ],
  providers: []
})
export class WorkerModule {}
