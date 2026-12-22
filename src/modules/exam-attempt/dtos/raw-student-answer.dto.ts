/**
 * Interface cho dữ liệu thô từ frontend (từ Redis draft)
 * Frontend bắt buộc gửi questionId
 */
export interface RawStudentAnswer {
  questionId?: string;
  answer?: unknown; // string | number | object | array
  fileUrls?: unknown; // string[] hoặc string
}

/**
 * Interface cho dữ liệu đã được chuẩn hóa, sẵn sàng lưu DB
 */
export interface NormalizedStudentAnswer {
  examAttemptId: string;
  questionId: string;
  answerText: string | null;
  fileUrls: string[];
}
