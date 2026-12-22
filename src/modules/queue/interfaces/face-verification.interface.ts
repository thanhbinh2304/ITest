export interface IFaceVerificationJobData {
  examAttemptId: string;
  accountId: string;
  occurredAt: Date;
  imageBuffer: string; // base64 — ảnh đã resize 320x240 từ FE (~25KB)
}
