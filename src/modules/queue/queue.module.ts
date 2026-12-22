import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QueueName } from 'common/constants';

import { FaceVerificationProducer } from './producers';

@Module({
  imports: [
    BullModule.registerQueue({
      name: QueueName.FACE_VERIFICATION_QUEUE
    })
  ],
  providers: [FaceVerificationProducer],
  exports: [FaceVerificationProducer]
})
export class QueueModule {}
