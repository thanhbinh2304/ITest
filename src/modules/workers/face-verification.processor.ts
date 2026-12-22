import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { QueueName } from 'common/constants';
import { FraudType } from 'generated/prisma/enums';
import { CustomLogger } from 'logger/logger.service';
import { ExamAttemptService } from 'modules/exam-attempt/services/exam-attempt.service';
import { ExamSessionSseService } from 'modules/exam-session/services/exam-session-sse.service';
import { FaceVerificationService } from 'modules/face-verification/services/face-verification.service';
import { FraudDetailService } from 'modules/fraud-detail/services/fraud-detail.service';
import { ProfileService } from 'modules/profile/services/profile.service';
import { IFaceVerificationJobData } from 'modules/queue/interfaces';

@Processor(QueueName.FACE_VERIFICATION_QUEUE)
export class FaceVerificationProcessor extends WorkerHost {
  constructor(
    private readonly profileService: ProfileService,
    private readonly faceVerificationService: FaceVerificationService,
    private readonly fraudDetailService: FraudDetailService,
    private readonly examSessionSseService: ExamSessionSseService,
    private readonly examAttemptService: ExamAttemptService,
    private readonly logger: CustomLogger
  ) {
    super();
    this.logger.setContext(FaceVerificationProcessor.name);
  }

  async process(job: Job<IFaceVerificationJobData>): Promise<void> {
    const { examAttemptId, imageBuffer, accountId, occurredAt } = job.data;

    // 1. Deserialize ảnh từ base64
    const file = {
      buffer: Buffer.from(imageBuffer, 'base64')
    } as Express.Multer.File;

    // 2. Lấy embedding đã đăng ký
    const faceEmbedding = await this.profileService.getFaceEmbeddingByAccountId(accountId);

    if (!faceEmbedding || faceEmbedding.length === 0) {
      this.logger.warn(`No face embedding found — accountId: ${accountId}`);
      return;
    }

    // 3. Gọi Python API verify
    const result = await this.faceVerificationService.verifyFace(file, faceEmbedding);

    // 4. Khớp → không làm gì
    if (result.status === 'CONFIRMED') {
      this.logger.log(`Face matched — attemptId: ${examAttemptId}`);
      return;
    }

    // 5. NEEDS_REVIEW → log warn, không ghi fraud
    if (result.status === 'NEEDS_REVIEW') {
      this.logger.warn(`Face needs review — attemptId: ${examAttemptId}, distance: ${result.distance}`);
      return;
    }

    // 6. REJECTED → ghi fraud + notify SSE
    this.logger.warn(`Face mismatch — attemptId: ${examAttemptId}, distance: ${result.distance}`);

    await this.examAttemptService.reportFraud(examAttemptId, FraudType.FACE_MISMATCH, occurredAt);
  }
}
