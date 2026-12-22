import { Prisma } from 'generated/prisma/client';

type RawStudentAnswer = {
  questionId?: string;
  answer?: unknown;
  fileUrls?: unknown;
};

/**
 * Helper class để chuẩn hóa dữ liệu student answer
 */
export class StudentAnswerNormalizer {
  /**
   * Chuẩn hóa một array các câu trả lời thô từ frontend/Redis
   * @param rawAnswers - Array câu trả lời chưa chuẩn hóa
   * @param examAttemptId - ID của lượt thi
   * @returns Array đã chuẩn hóa, sẵn sàng insert DB
   */
  normalizeAnswers(rawAnswers: unknown[], examAttemptId: string): Prisma.StudentAnswerCreateManyInput[] {
    if (!Array.isArray(rawAnswers) || rawAnswers.length === 0) {
      return [];
    }

    // Dùng Map để tránh duplicate theo questionId trong cùng 1 batch
    const payloadByQuestionId = new Map<string, Prisma.StudentAnswerCreateManyInput>();

    for (const item of rawAnswers) {
      const normalized = this.normalizeAnswer(item as RawStudentAnswer, examAttemptId);
      if (normalized) {
        payloadByQuestionId.set(normalized.questionId, normalized);
      }
    }

    return Array.from(payloadByQuestionId.values());
  }

  /**
   * Chuẩn hóa một câu trả lời
   * @param raw - Câu trả lời thô
   * @param examAttemptId - ID của lượt thi
   * @returns Dữ liệu đã chuẩn hóa hoặc null nếu không hợp lệ
   */
  private normalizeAnswer(raw: RawStudentAnswer, examAttemptId: string): Prisma.StudentAnswerCreateManyInput | null {
    if (!raw || typeof raw !== 'object') {
      return null;
    }

    // Chỉ nhận questionId từ payload client.
    const questionId = this.resolveQuestionId(raw.questionId);
    if (!questionId) {
      return null;
    }

    // Chuẩn hóa đáp án về dạng text (stringify nếu cần)
    const answerText = this.normalizeAnswerText(raw.answer);

    // Chuẩn hóa danh sách file đính kèm
    const fileUrls = this.normalizeFileUrls(raw.fileUrls);

    return {
      examAttemptId,
      questionId,
      answerText,
      fileUrls
    };
  }

  /**
   * Resolve questionId từ payload
   */
  private resolveQuestionId(questionId?: string): string | null {
    if (typeof questionId === 'string' && questionId.length > 0) {
      return questionId;
    }

    return null;
  }

  /**
   * Chuẩn hóa answer về string để lưu DB
   * - String: giữ nguyên
   * - Number/Boolean/Object/Array: JSON.stringify
   * - null/undefined: null
   */
  private normalizeAnswerText(answer: unknown): string | null {
    if (answer === null || answer === undefined) {
      return null;
    }

    if (typeof answer === 'string') {
      return answer;
    }

    // Stringify các kiểu dữ liệu khác (number, boolean, object, array)
    return JSON.stringify(answer);
  }

  /**
   * Chuẩn hóa file URLs
   * - Array: trim và filter empty
   * - String: convert thành array
   * - Other: return empty array
   */
  private normalizeFileUrls(fileUrls: unknown): string[] {
    if (Array.isArray(fileUrls)) {
      return fileUrls.map((url) => String(url).trim()).filter((url) => url.length > 0);
    }

    if (typeof fileUrls === 'string' && fileUrls.trim().length > 0) {
      return [fileUrls.trim()];
    }

    return [];
  }
}
