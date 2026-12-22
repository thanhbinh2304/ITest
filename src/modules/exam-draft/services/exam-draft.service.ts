import { Injectable } from '@nestjs/common';
import { CustomLogger } from 'logger/logger.service';
import { RedisService } from 'modules/redis/redis.service';
import { getCacheExamDraftKey } from 'shared/utils';

export interface DraftAnswer extends Record<string, unknown> {
  questionId?: string;
  answer?: unknown;
  updatedAtTs?: number;
}

export interface CachedSubmission {
  answers: DraftAnswer[];
}

@Injectable()
export class ExamDraftService {
  constructor(
    private readonly redisService: RedisService,
    private readonly logger: CustomLogger
  ) {
    this.logger.setContext(ExamDraftService.name);
  }

  // ================================================================
  // PUBLIC — dùng bởi ExamAttemptService và ExamSessionService
  // ================================================================

  /**
   * Lưu draft bài làm vào Redis Hash.
   * Mỗi câu hỏi là 1 field riêng → overwrite theo từng câu, không ghi đè toàn bộ draft.
   */
  async saveDraft(
    examSessionId: string,
    studentId: string,
    changes: Array<Record<string, unknown>>,
    ttlSeconds: number
  ): Promise<void> {
    const draftKey = getCacheExamDraftKey(examSessionId, studentId);
    const draftFields = this.buildDraftHashFields(changes);

    if (Object.keys(draftFields).length === 0) return;

    // ✅ HSET — lưu dạng Hash, overwrite từng field theo questionId
    await this.redisService.hmset(draftKey, draftFields);

    if (ttlSeconds > 0) {
      await this.redisService.expire(draftKey, ttlSeconds);
    }
  }

  /**
   * Đọc draft bài làm từ Redis Hash.
   * Trả về mảng answers đã được normalize và dedup theo questionId.
   */
  async getDraftAnswers(examSessionId: string, studentId: string): Promise<Array<Record<string, unknown>>> {
    const draftKey = getCacheExamDraftKey(examSessionId, studentId);
    return this.getDraftAnswersByKey(draftKey);
  }

  /**
   * Đọc draft bài làm từ Redis Hash theo key trực tiếp.
   * Dùng khi caller đã có sẵn draftKey.
   */
  async getDraftAnswersByKey(draftKey: string): Promise<Array<Record<string, unknown>>> {
    try {
      // ✅ HGETALL — đọc đúng kiểu Hash, tránh WRONGTYPE error
      const hashData = await this.redisService.hgetall(draftKey);

      if (!hashData || Object.keys(hashData).length === 0) return [];

      const parsedAnswers = Object.values(hashData)
        .map((item) => this.safeParseDraftHashItem(item))
        .filter((item): item is Record<string, unknown> => item !== null);

      return this.normalizeDraftAnswers(parsedAnswers);
    } catch (error) {
      this.logger.warn(`Failed to read draft — key: ${draftKey}`, error);
      return [];
    }
  }

  /**
   * Lấy cached submission khi thí sinh vào lại ca thi.
   * Trả về null nếu không có draft hoặc Redis lỗi.
   */
  async getCachedSubmission(examSessionId: string, studentId: string): Promise<CachedSubmission | null> {
    try {
      const answers = await this.getDraftAnswers(examSessionId, studentId);
      if (answers.length === 0) return null;
      return { answers };
    } catch (error) {
      this.logger.error(
        `Failed to get cached submission — sessionId: ${examSessionId}, studentId: ${studentId}`,
        error
      );
      return null;
    }
  }

  /**
   * Xóa draft sau khi thí sinh nộp bài.
   */
  async deleteDraft(examSessionId: string, studentId: string): Promise<void> {
    const draftKey = getCacheExamDraftKey(examSessionId, studentId);
    this.redisService.delete(draftKey).catch((error) => {
      this.logger.warn(`Failed to delete draft — key: ${draftKey}`, error);
    });
  }

  /**
   * Xóa draft theo key trực tiếp.
   */
  async deleteDraftByKey(draftKey: string): Promise<void> {
    this.redisService.delete(draftKey).catch((error) => {
      this.logger.warn(`Failed to delete draft — key: ${draftKey}`, error);
    });
  }

  // ================================================================
  // PRIVATE — internal helpers
  // ================================================================

  /**
   * Chuyển mảng changes từ client thành object field-value cho Redis Hash.
   * Key: qid:<questionId>
   */
  private buildDraftHashFields(changes: Array<Record<string, unknown>>): Record<string, string> {
    const fields: Record<string, string> = {};

    for (const change of changes ?? []) {
      if (!change || typeof change !== 'object') continue;

      const key = this.resolveDraftFieldKey(change);
      if (!key) continue;

      // Serialize thành string để lưu vào Redis Hash field
      try {
        fields[key] = JSON.stringify(change);
      } catch {
        // Bỏ qua nếu không serialize được
      }
    }

    return fields;
  }

  /**
   * Tạo field key chuẩn cho 1 bản ghi draft.
   * Format: qid:<questionId>
   */
  private resolveDraftFieldKey(change: Record<string, unknown>): string | null {
    const questionId = change.questionId;
    if (typeof questionId === 'string' && questionId.trim().length > 0) {
      return `qid:${questionId.trim()}`;
    }
    return null;
  }

  /**
   * Gộp danh sách draft answers theo key câu hỏi.
   * Nếu cùng 1 key xuất hiện nhiều lần → giữ bản có updatedAtTs mới nhất.
   */
  private normalizeDraftAnswers(answers: Array<Record<string, unknown>>): Array<Record<string, unknown>> {
    const merged = new Map<string, Record<string, unknown>>();

    for (const answer of answers) {
      const key = this.resolveDraftFieldKey(answer);
      if (!key) continue;

      const existing = merged.get(key);
      if (!existing || this.resolveDraftUpdatedAt(answer) >= this.resolveDraftUpdatedAt(existing)) {
        merged.set(key, answer);
      }
    }

    return Array.from(merged.values());
  }

  /**
   * Lấy timestamp cập nhật của 1 answer để so sánh bản mới/cũ.
   * Trả về 0 nếu thiếu hoặc sai định dạng.
   */
  private resolveDraftUpdatedAt(answer: Record<string, unknown>): number {
    const updatedAt = Number(answer.updatedAtTs);
    return Number.isFinite(updatedAt) && updatedAt > 0 ? Math.floor(updatedAt) : 0;
  }

  /**
   * Parse 1 field value trong Redis Hash draft.
   * Trả null nếu JSON không hợp lệ hoặc không phải object.
   */
  private safeParseDraftHashItem(value: string): Record<string, unknown> | null {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  }
}
