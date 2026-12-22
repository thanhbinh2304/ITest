import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { Queue } from 'bullmq';
import { QueueName } from 'common/constants';

import { IFaceVerificationJobData } from '../interfaces';

@Injectable()
export class FaceVerificationProducer {
  constructor(@InjectQueue(QueueName.FACE_VERIFICATION_QUEUE) private readonly faceVerificationQueue: Queue) {}

  async faceVerification(data: IFaceVerificationJobData) {
    await this.faceVerificationQueue.add(
      QueueName.FACE_VERIFICATION_QUEUE,
      {
        examAttemptId: data.examAttemptId,
        accountId: data.accountId,
        occurredAt: data.occurredAt,
        imageBuffer: data.imageBuffer
      },
      {
        attempts: 2,
        backoff: { type: 'fixed', delay: 3000 },
        removeOnComplete: true,
        // Không giữ job lỗi: dữ liệu job chứa ảnh khuôn mặt (base64)
        removeOnFail: true
      }
    );
  }
}
