import { GoogleGenAI } from '@google/genai';
import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import pLimit from 'p-limit';
import { PDFDocument } from 'pdf-lib';

// Dạng tối giản của question trong JSON output từ model để xử lý hậu kiểm.
type ParsedQuestionLike = {
  questionNumber?: number;
  questionText?: string | null;
  questionType?: string;
  options?: unknown[] | null;
  mediaPlaceholders?: unknown[] | null;
};

// Dạng tối giản của questionGroup trong JSON output từ model.
type ParsedQuestionGroupLike = {
  groupInstruction?: string;
  questionIndices?: number[];
  mediaPlaceholders?: unknown[];
};

// Dạng tối giản của part trong JSON output từ model để xử lý hậu kiểm.
type ParsedPartLike = {
  partIndex?: number;
  partTitle?: string;
  partDescription?: string | null;
  questionType?: string;
  mediaPlaceholders?: unknown[];
  questionGroups?: ParsedQuestionGroupLike[];
  questions?: ParsedQuestionLike[] | null;
};

// Dạng tối giản của root JSON output từ model.
type ParsedExamLike = {
  hasParts?: boolean;
  parts?: ParsedPartLike[] | null;
};

@Injectable()
export class GeminiService {
  private readonly logger = new Logger(GeminiService.name);
  private genAI: GoogleGenAI;

  // ─── Tuning params ──────────────────────────────────────────
  private readonly overlapPages = 1;
  private readonly minPagesToParallelize = 4;
  private readonly maxParallelLimit = 6;
  private readonly model = 'gemini-3.5-flash-lite';

  constructor(private readonly configService: ConfigService) {
    this.genAI = new GoogleGenAI({
      apiKey: this.configService.get<string>('GEMINI_API_KEY')
    });
  }

  /**
   * Entry point: Gửi prompt + PDF cho Gemini, trả về JSON đã hậu xử lý.
   * - PDF ngắn (< minPagesToParallelize): gửi 1 request duy nhất.
   * - PDF dài: chia chunk + gửi song song + merge.
   */
  async generateText(prompt: string, urlPdf: string): Promise<unknown> {
    if (!urlPdf) throw new BadRequestException('Không có file PDF');

    const t0 = Date.now();

    // ── Fetch PDF ────────────────────────────────────────────
    const pdfBuffer = await this.fetchPdf(urlPdf);
    this.logger.log(`⏱ Fetch PDF: ${Date.now() - t0}ms`);

    // ── Đếm trang ───────────────────────────────────────────
    const pageCount = await this.getPdfPageCount(pdfBuffer);
    this.logger.log(`⏱ Page count: ${pageCount} — elapsed ${Date.now() - t0}ms`);

    // ── Xử lý PDF ngắn: 1 request duy nhất ─────────────────
    if (pageCount < this.minPagesToParallelize) {
      this.logger.log('Mode: single request (PDF ngắn)');
      const rawPayload = await this.generateRawContent(prompt, pdfBuffer, pageCount);
      this.logger.log(`⏱ Gemini done: ${Date.now() - t0}ms`);
      return this.postProcessPayload(rawPayload);
    }

    // ── Xử lý PDF dài: chunk + parallel ────────────────────
    const strategy = this.getChunkStrategy(pageCount);
    this.logger.log(`Mode: parallel — chunkSize=${strategy.chunkSize}, limit=${strategy.parallelLimit}`);

    const chunks = await this.createPdfChunksWithOverlap(pdfBuffer, strategy.chunkSize, this.overlapPages);
    this.logger.log(`⏱ Chunks created (${chunks.length}): ${Date.now() - t0}ms`);

    // Gọi Gemini song song với rate limiter
    const limiter = pLimit(strategy.parallelLimit);
    const chunkPayloads = await Promise.all(
      chunks.map((chunk, i) =>
        limiter(async () => {
          const result = await this.generateRawContent(prompt, chunk.pdf, pageCount);
          this.logger.log(`⏱ Chunk ${i + 1}/${chunks.length} done: ${Date.now() - t0}ms`);
          return result;
        })
      )
    );

    this.logger.log(`⏱ All Gemini calls done: ${Date.now() - t0}ms`);

    const mergedPayload = this.mergeExamPayloads(chunkPayloads);
    const result = this.postProcessPayload(mergedPayload);

    this.logger.log(`⏱ Total: ${Date.now() - t0}ms`);
    return result;
  }

  // ─── Fetch PDF từ URL ──────────────────────────────────────
  private async fetchPdf(urlPdf: string): Promise<Buffer> {
    const response = await fetch(urlPdf);
    if (!response.ok) {
      throw new BadRequestException(`Không thể fetch PDF: ${response.statusText}`);
    }
    const arrayBuffer = await response.arrayBuffer();
    return Buffer.from(arrayBuffer);
  }

  // ─── Tính chunk strategy theo số trang ────────────────────
  private getChunkStrategy(pageCount: number): { chunkSize: number; parallelLimit: number } {
    const desiredChunks =
      pageCount >= 60 ? 6 : pageCount >= 40 ? 5 : pageCount >= 28 ? 4 : pageCount >= 16 ? 3 : pageCount >= 4 ? 2 : 1;

    const chunkSize = Math.ceil(pageCount / desiredChunks) + this.overlapPages;

    return {
      chunkSize,
      parallelLimit: Math.min(this.maxParallelLimit, desiredChunks)
    };
  }

  // ─── Đếm số trang PDF ─────────────────────────────────────
  private async getPdfPageCount(pdfBuffer: Buffer): Promise<number> {
    const doc = await PDFDocument.load(pdfBuffer);
    return doc.getPageCount();
  }

  /**
   * Tạo các chunk PDF có overlap.
   * ⚡ Song song hóa: tất cả chunk được tạo cùng lúc thay vì tuần tự.
   */
  private async createPdfChunksWithOverlap(
    pdfBuffer: Buffer,
    chunkSize: number,
    overlapPages: number
  ): Promise<Array<{ startPage: number; endPage: number; pdf: Buffer }>> {
    const sourceDoc = await PDFDocument.load(pdfBuffer);
    const totalPages = sourceDoc.getPageCount();
    const step = Math.max(1, chunkSize - overlapPages);

    const ranges: Array<{ start: number; end: number }> = [];
    for (let start = 0; start < totalPages; start += step) {
      const end = Math.min(totalPages, start + chunkSize);
      ranges.push({ start, end });
      if (end >= totalPages) break;
    }

    return Promise.all(
      ranges.map(async ({ start, end }) => {
        const targetDoc = await PDFDocument.create();
        const indices = Array.from({ length: end - start }, (_, i) => start + i);
        const pages = await targetDoc.copyPages(sourceDoc, indices);
        pages.forEach((page) => targetDoc.addPage(page));
        const bytes = await targetDoc.save();
        return {
          startPage: start + 1,
          endPage: end,
          pdf: Buffer.from(bytes)
        };
      })
    );
  }

  // ─── Gọi Gemini với 1 chunk PDF ───────────────────────────
  private async generateRawContent(prompt: string, pdfBuffer: Buffer, pageCount: number): Promise<unknown> {
    const contents = [
      { text: prompt },
      {
        inlineData: {
          mimeType: 'application/pdf',
          data: pdfBuffer.toString('base64')
        }
      }
    ];

    const response = await this.genAI.models.generateContent({
      model: this.model,
      contents,
      config: {
        temperature: 0,
        thinkingConfig: {
          thinkingBudget: this.getThinkingBudget(pageCount)
        }
      }
    });

    const cleanedText = this.cleanJsonResponse(response.text);
    return JSON.parse(cleanedText);
  }

  /**
   * Merge nhiều chunk payload thành 1.
   * - hasParts = false → flatten tất cả vào 1 part
   * - hasParts = true → giữ nguyên part structure, merge theo partIndex
   */
  private mergeExamPayloads(payloads: unknown[]): unknown {
    const examPayloads = payloads.filter((p): p is ParsedExamLike => this.isParsedExamLike(p));
    if (examPayloads.length === 0) return payloads[0] ?? {};

    const hasParts = examPayloads[0]?.hasParts ?? false;

    return hasParts ? this.mergeWithParts(examPayloads) : this.mergeFlat(examPayloads);
  }

  /**
   * Merge cho đề có nhiều PARTS thật.
   * Gộp questions + groups theo từng partIndex riêng biệt.
   */
  private mergeWithParts(examPayloads: ParsedExamLike[]): unknown {
    // Gom tất cả parts từ tất cả chunks, group theo partIndex
    const partMap = new Map<number, ParsedPartLike[]>();

    for (const payload of examPayloads) {
      for (const part of payload.parts ?? []) {
        const idx = part.partIndex ?? 1;
        if (!partMap.has(idx)) partMap.set(idx, []);
        partMap.get(idx)!.push(part);
      }
    }

    // Merge từng partIndex
    const mergedParts = Array.from(partMap.entries())
      .sort(([a], [b]) => a - b)
      .map(([partIndex, parts]) => {
        const firstPart = parts[0];

        const allQuestions = parts.flatMap((p) => p.questions ?? []);
        const allGroups = parts.flatMap((p) => p.questionGroups ?? []);

        const sortedQuestions = this.deduplicateQuestions(allQuestions);
        const uniqueGroups = this.deduplicateGroups(allGroups);

        return {
          partIndex,
          partTitle: firstPart.partTitle ?? `PART ${partIndex}`,
          partDescription: firstPart.partDescription ?? null,
          questionType: firstPart.questionType ?? 'mixed',
          mediaPlaceholders: firstPart.mediaPlaceholders ?? [],
          questionGroups: uniqueGroups,
          questions: sortedQuestions
        };
      });

    this.logger.log(`mergeWithParts: ${mergedParts.length} parts`);

    return {
      hasParts: true,
      parts: mergedParts
    };
  }

  /**
   * Merge cho đề KHÔNG có parts (hasParts = false).
   * Flatten tất cả vào 1 part duy nhất.
   */
  private mergeFlat(examPayloads: ParsedExamLike[]): unknown {
    const allQuestions = examPayloads.flatMap((p) => p.parts ?? []).flatMap((part) => part.questions ?? []);
    const allGroups = examPayloads.flatMap((p) => p.parts ?? []).flatMap((part) => part.questionGroups ?? []);

    const sortedQuestions = this.deduplicateQuestions(allQuestions);
    const uniqueGroups = this.deduplicateGroups(allGroups);

    const firstPart = examPayloads[0]?.parts?.[0] ?? {};

    this.logger.log(
      `mergeFlat: ${allQuestions.length} raw questions → ${sortedQuestions.length} unique | ` +
        `${allGroups.length} raw groups → ${uniqueGroups.length} unique`
    );

    return {
      hasParts: false,
      parts: [
        {
          partIndex: 1,
          partTitle: (firstPart as ParsedPartLike).partTitle ?? 'DEFAULT',
          partDescription: (firstPart as ParsedPartLike).partDescription ?? null,
          questionType: (firstPart as ParsedPartLike).questionType ?? 'mixed',
          mediaPlaceholders: (firstPart as ParsedPartLike).mediaPlaceholders ?? [],
          questionGroups: uniqueGroups,
          questions: sortedQuestions
        }
      ]
    };
  }

  /**
   * Dedup questions:
   * - Theo questionIndex (globally unique) — giữ lần đầu
   * - Fallback theo questionText nếu không có index
   */
  private deduplicateQuestions(allQuestions: ParsedQuestionLike[]): ParsedQuestionLike[] {
    const uniqueByIndexMap = new Map<number, ParsedQuestionLike>();
    const questionsWithoutIndex: ParsedQuestionLike[] = [];

    for (const q of allQuestions) {
      const idx = q.questionNumber;
      if (idx !== undefined && idx !== null) {
        if (!uniqueByIndexMap.has(idx)) uniqueByIndexMap.set(idx, q);
      } else {
        questionsWithoutIndex.push(q);
      }
    }

    const seenTexts = new Set<string>();
    const uniqueByText = questionsWithoutIndex.filter((q) => {
      const key = (q.questionText ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
      if (!key || seenTexts.has(key)) return false;
      seenTexts.add(key);
      return true;
    });

    return [
      ...Array.from(uniqueByIndexMap.values()).sort((a, b) => (a.questionNumber ?? 0) - (b.questionNumber ?? 0)),
      ...uniqueByText
    ];
  }

  /**
   * Dedup groups:
   * - Cùng instruction → merge indices (xử lý chunk overlap)
   * - Mỗi questionIndex chỉ thuộc 1 group (first-win)
   * - Sort theo questionIndex nhỏ nhất
   */
  private deduplicateGroups(allGroups: ParsedQuestionGroupLike[]): ParsedQuestionGroupLike[] {
    this.logger.log('=== RAW GROUPS BEFORE DEDUP ===');
    allGroups.forEach((g, i) => {
      this.logger.log(
        `Group ${i}: indices=[${g.questionIndices}] | key="${(g.groupInstruction ?? '').trim().slice(0, 80)}"`
      );
    });

    // Bước 1: Cùng instruction → merge indices
    const groupMap = new Map<string, ParsedQuestionGroupLike>();
    for (const g of allGroups) {
      const key = (g.groupInstruction ?? '').trim();
      if (!groupMap.has(key)) {
        groupMap.set(key, { ...g, questionIndices: [...(g.questionIndices ?? [])] });
      } else {
        const existing = groupMap.get(key)!;
        const merged = new Set([...(existing.questionIndices ?? []), ...(g.questionIndices ?? [])]);
        existing.questionIndices = [...merged].sort((a, b) => a - b);
        // Giữ instruction dài hơn (có passage đầy đủ hơn)
        if ((g.groupInstruction ?? '').length > (existing.groupInstruction ?? '').length) {
          existing.groupInstruction = g.groupInstruction;
        }
      }
    }

    // Bước 2: Sort groups theo questionIndex nhỏ nhất
    const sortedGroups = Array.from(groupMap.values()).sort(
      (a, b) => Math.min(...(a.questionIndices ?? [0])) - Math.min(...(b.questionIndices ?? [0]))
    );

    // Bước 3: Merge groups liền kề có cùng prefix 120 ký tự
    // (xử lý Gemini output cùng passage nhưng instruction bị truncate khác nhau)
    const mergedGroups: ParsedQuestionGroupLike[] = [];
    for (const group of sortedGroups) {
      const prefix = (group.groupInstruction ?? '').trim().slice(0, 120);
      const last = mergedGroups[mergedGroups.length - 1];
      const lastPrefix = last ? (last.groupInstruction ?? '').trim().slice(0, 120) : null;
      const lastMax = last ? Math.max(...(last.questionIndices ?? [0])) : -1;
      const curMin = Math.min(...(group.questionIndices ?? [0]));

      if (last && lastPrefix === prefix && curMin <= lastMax + 3) {
        const merged = new Set([...(last.questionIndices ?? []), ...(group.questionIndices ?? [])]);
        last.questionIndices = [...merged].sort((a, b) => a - b);
        if ((group.groupInstruction ?? '').length > (last.groupInstruction ?? '').length) {
          last.groupInstruction = group.groupInstruction;
        }
      } else {
        mergedGroups.push({ ...group });
      }
    }

    // Bước 4: Global dedup indices — mỗi index chỉ thuộc 1 group (first-win sau khi đã merge)
    const claimedIndices = new Set<number>();
    const finalGroups: ParsedQuestionGroupLike[] = [];

    for (const group of mergedGroups) {
      const cleanedIndices = (group.questionIndices ?? []).filter((idx) => !claimedIndices.has(idx));
      cleanedIndices.forEach((idx) => claimedIndices.add(idx));
      if (cleanedIndices.length > 0) {
        finalGroups.push({ ...group, questionIndices: cleanedIndices });
      }
    }

    this.logger.log('=== FINAL GROUPS AFTER DEDUP ===');
    finalGroups.forEach((g, i) => {
      this.logger.log(
        `Final Group ${i}: indices=[${g.questionIndices}] | key="${(g.groupInstruction ?? '').slice(0, 80)}"`
      );
    });

    return finalGroups;
  }

  private postProcessPayload(payload: unknown): unknown {
    const normalized = this.normalizeSharedInstructions(payload);
    const indexed = this.normalizeQuestionIndices(normalized);
    return this.fixOrphanQuestions(indexed); // ← thêm bước này
  }

  /**
   * Tìm questions không thuộc group nào → gán vào group gần nhất phía trước
   */
  private fixOrphanQuestions(payload: unknown): unknown {
    if (!this.isParsedExamLike(payload)) return payload;

    for (const part of payload.parts ?? []) {
      const questions = Array.isArray(part.questions) ? part.questions : [];
      const groups = Array.isArray(part.questionGroups) ? part.questionGroups : [];

      if (groups.length === 0 || questions.length === 0) continue;

      const claimedSet = new Set<number>(groups.flatMap((g) => g.questionIndices ?? []));

      const orphans = questions
        .map((q) => q.questionNumber)
        .filter((idx): idx is number => idx !== undefined && !claimedSet.has(idx))
        .sort((a, b) => a - b);

      if (orphans.length === 0) continue;

      // Sort groups theo maxIndex để tìm đúng group gần nhất
      const sortedGroups = [...groups].sort(
        (a, b) => Math.max(...(a.questionIndices ?? [0])) - Math.max(...(b.questionIndices ?? [0]))
      );

      for (const orphanIdx of orphans) {
        // Tìm group có maxIndex lớn nhất mà vẫn < orphanIdx
        let bestGroup: ParsedQuestionGroupLike | null = null;

        for (const g of sortedGroups) {
          const maxIdx = Math.max(...(g.questionIndices ?? [0]));
          if (maxIdx < orphanIdx) {
            bestGroup = g; // sortedGroups tăng dần → group cuối cùng thỏa mãn là gần nhất
          }
        }

        if (bestGroup) {
          bestGroup.questionIndices = [...(bestGroup.questionIndices ?? []), orphanIdx].sort((a, b) => a - b);
        }
      }
    }

    return payload;
  }
  /**
   * Tách instruction dùng chung cho nhiều câu trong cùng part.
   */
  private normalizeSharedInstructions(payload: unknown): unknown {
    if (!this.isParsedExamLike(payload)) return payload;

    const parts = Array.isArray(payload.parts) ? payload.parts : [];

    for (const part of parts) {
      const questions = Array.isArray(part.questions) ? part.questions : [];
      if (questions.length === 0) continue;

      for (let qi = 0; qi < questions.length; qi++) {
        const question = questions[qi];
        const rawText = (question.questionText ?? '').trim();
        if (!rawText) continue;

        const extracted = this.extractSharedInstruction(rawText);
        if (!extracted) continue;

        if (!this.shouldPromoteSharedInstruction(questions, qi, extracted.instruction)) continue;

        part.partDescription = this.mergePartDescription(part.partDescription, extracted.instruction);
        question.questionText = extracted.questionText;
      }
    }

    return payload;
  }

  private extractSharedInstruction(rawText: string): { instruction: string; questionText: string } | null {
    const markerPattern = /(Question\s*\d+\s*[:.])|(Câu\s*\d+\s*[:.])/i;
    const markerMatch = markerPattern.exec(rawText);

    if (!markerMatch || markerMatch.index <= 0) return null;

    const instruction = rawText.slice(0, markerMatch.index).trim();
    const questionText = rawText.slice(markerMatch.index).trim();

    if (!instruction || !questionText || instruction.length < 20) return null;

    return { instruction, questionText };
  }

  private shouldPromoteSharedInstruction(
    questions: ParsedQuestionLike[],
    currentIndex: number,
    instruction: string
  ): boolean {
    const lookAhead = questions.slice(currentIndex + 1, currentIndex + 4);

    const hasNeighborMarkers = lookAhead.some((q) =>
      /^(Question\s*\d+\s*[:.])|(Câu\s*\d+\s*[:.])/i.test((q.questionText ?? '').trim())
    );

    if (hasNeighborMarkers) return true;

    const repeatedCount = questions.filter((q) => (q.questionText ?? '').trim().startsWith(instruction)).length;

    return repeatedCount >= 2;
  }

  private mergePartDescription(currentDescription: string | null | undefined, instruction: string): string {
    const normalized = (currentDescription ?? '').trim();
    if (!normalized) return instruction;
    if (normalized.includes(instruction)) return normalized;
    return `${normalized}\n${instruction}`;
  }

  private isParsedExamLike(payload: unknown): payload is ParsedExamLike {
    return typeof payload === 'object' && payload !== null && 'parts' in payload;
  }

  /**
   * Chuẩn hóa questionIndex:
   * - Global liên tục qua nhiều part.
   * - Hoặc reset theo từng part (detect tự động).
   */
  private normalizeQuestionIndices(payload: unknown): unknown {
    if (!this.isParsedExamLike(payload)) return payload;

    const parts = Array.isArray(payload.parts) ? payload.parts : [];
    if (parts.length === 0) return payload;

    const partFirstNumbers = parts.map((part) => {
      const questions = Array.isArray(part.questions) ? part.questions : [];
      for (const q of questions) {
        const n = this.extractQuestionNumber(q.questionText ?? '');
        if (n !== null) return n;
      }
      return null;
    });

    const resetPerPart =
      partFirstNumbers.some((v) => v !== null) && partFirstNumbers.filter((v) => v === 1).length >= 2;

    let globalFallback = 1;

    for (const part of parts) {
      const questions = Array.isArray(part.questions) ? part.questions : [];
      let partFallback = 1;

      for (const question of questions) {
        // Ưu tiên số in trong đề (text), rồi tới số model trả về; chỉ khi không có mới tự đếm tiếp
        const modelNumber =
          Number.isInteger(question.questionNumber) && (question.questionNumber as number) > 0
            ? (question.questionNumber as number)
            : null;
        const explicit = this.extractQuestionNumber(question.questionText ?? '') ?? modelNumber;

        if (explicit !== null) {
          question.questionNumber = explicit;
          globalFallback = Math.max(globalFallback, explicit + 1);
          partFallback = Math.max(partFallback, explicit + 1);
          continue;
        }

        if (resetPerPart) {
          question.questionNumber = partFallback++;
        } else {
          question.questionNumber = globalFallback++;
        }
      }
    }

    return payload;
  }

  private extractQuestionNumber(text: string): number | null {
    const normalized = text.trim();
    if (!normalized) return null;
    const marker = /(?:Question|Câu)\s*(\d+)\s*(?:[:.]|$)/i.exec(normalized);
    if (!marker) return null;
    const value = Number(marker[1]);
    return Number.isFinite(value) && value > 0 ? value : null;
  }

  /**
   * Dọn JSON response từ model:
   * - Bỏ markdown code fence.
   * - Bỏ prefix "json" dư.
   * - Bỏ newline đầu chuỗi.
   */
  private cleanJsonResponse(text?: string): string {
    if (!text) return '';
    return text
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/```\s*$/i, '')
      .replace(/^json\s*/i, '')
      .replace(/^[\n\r]+/, '')
      .trim();
  }

  private getThinkingBudget(pageCount: number): number {
    if (pageCount <= 4) return 512;
    if (pageCount <= 8) return 1024;
    return 2048;
  }
}
