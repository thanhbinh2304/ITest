import { WrapperType } from 'common/types/wrapper.type';
import { BadRequestException, forwardRef, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { GeminiService } from 'modules/gemini/gemini.service';
import { ExamSetService } from 'modules/exam-set/services/exam-set.service';
import { QuestionAnswerService } from 'modules/question-answer/services/question-answer.service';
import { PrismaService } from 'modules/prisma/prisma.service';
import { StorageService } from 'modules/storage/services/storage.service';
import { ExamStatus, Prisma, QuestionType } from 'generated/prisma/client';
import { ExamShuffleHelper, paginate } from 'shared/helpers';
import { env } from 'config';
import { AppConfig, SAFE_MESSAGES } from 'common/constants';
import { AccountService } from 'modules/account/services/account.service';

import { ExamRepository } from '../repositories/exam.repository';
import { CreateExamDto, ExamSearchDto, ParsedExamJson, ParsedPart, UpdateStatusDto } from '../dtos';

@Injectable()
export class ExamService {
  constructor(
    private readonly examRepo: ExamRepository,
    @Inject(forwardRef(() => AccountService))
    private readonly accountService: WrapperType<AccountService>,
    private readonly geminiService: GeminiService,
    private readonly questionAnswerService: QuestionAnswerService,
    private readonly examSetService: ExamSetService,
    private readonly prisma: PrismaService,
    private readonly storageService: StorageService
  ) {}

  // ── Validators

  private validatePart(part: ParsedPart) {
    const questionGroups = Array.isArray(part?.questionGroups) ? part.questionGroups : [];
    const questions = Array.isArray(part?.questions) ? part.questions : [];

    // Nếu không có group thì questions phải có ít nhất 1
    if (questionGroups.length === 0) {
      if (questions.length === 0) {
        throw new BadRequestException(SAFE_MESSAGES.INVALID_EXAM_STRUCTURE);
      }
      return; // ← bỏ qua validate group nếu là flat structure
    }

    const questionMap = new Map<number, any>(questions.map((q) => [Number(q?.questionNumber), q]));
    const seenIndices = new Set<number>();

    questionGroups.forEach((group) => {
      const questionIndices = Array.isArray(group?.questionIndices) ? group.questionIndices : [];

      if (questionIndices.length === 0) {
        throw new BadRequestException(SAFE_MESSAGES.INVALID_EXAM_STRUCTURE);
      }

      questionIndices.forEach((qIndex: number) => {
        if (seenIndices.has(qIndex)) {
          throw new BadRequestException(SAFE_MESSAGES.INVALID_EXAM_STRUCTURE);
        }
        if (!questionMap.has(qIndex)) {
          throw new BadRequestException(SAFE_MESSAGES.INVALID_EXAM_STRUCTURE);
        }
        seenIndices.add(qIndex);
      });
    });
  }

  async create(examDto: CreateExamDto, createdBy: string) {
    const { answers, parsedJson, examData } = this.extractExamFields(examDto);
    const status = await this.resolveExamStatus(createdBy);

    return this.prisma.$transaction(
      async (tx) => {
        await this.validateExamSet(tx, examDto.examSetId);

        const exam = await this.createExamRecord(tx, examData, createdBy, status);
        const questionIdMap = await this.insertParts(tx, exam.examId, parsedJson);

        if (answers?.length) {
          await this.upsertAnswers(tx, exam.examId, answers, questionIdMap);
        }

        return exam;
      },
      { timeout: 20000 }
    );
  }

  // ─── Private helpers

  private extractExamFields(examDto: CreateExamDto) {
    const { answers, parsedJson, ...examData } = examDto;
    return { answers, parsedJson, examData };
  }

  private async resolveExamStatus(accountId: string): Promise<ExamStatus> {
    const roleName = await this.accountService.getRoleNameByAccountId(accountId);
    return roleName === AppConfig.ROLE.ADMIN ? ExamStatus.ACCEPTED : ExamStatus.PENDING;
  }

  private async validateExamSet(tx: Prisma.TransactionClient, examSetId: string): Promise<void> {
    const examSet = await tx.examSet.findUnique({ where: { examSetId } });
    if (!examSet) throw new BadRequestException(SAFE_MESSAGES.NOT_FOUND);
  }

  private async createExamRecord(
    tx: Prisma.TransactionClient,
    examData: Omit<CreateExamDto, 'answers' | 'parsedJson'>,
    createdBy: string,
    status: ExamStatus
  ) {
    return tx.exam.create({ data: { ...examData, createdBy, status } });
  }

  private async insertParts(
    tx: Prisma.TransactionClient,
    examId: string,
    parsedJson: ParsedExamJson
  ): Promise<Map<string, string>> {
    const parts = Array.isArray(parsedJson?.parts) ? parsedJson.parts : [];
    if (!parts.length) throw new BadRequestException(SAFE_MESSAGES.INVALID_EXAM_STRUCTURE);

    parts.forEach((part) => this.validatePart(part));

    const questionIdMap = new Map<string, string>();

    await Promise.all(parts.map((part) => this.insertSinglePart(tx, examId, part, questionIdMap)));

    return questionIdMap;
  }

  private async insertSinglePart(
    tx: Prisma.TransactionClient,
    examId: string,
    part: any,
    questionIdMap: Map<string, string>
  ): Promise<void> {
    const safePartIndex = this.safePositiveInt(part?.partIndex, 1);

    const createdPart = await tx.part.create({
      data: {
        examId,
        partIndex: safePartIndex,
        content: this.buildPartContent(part),
        mediaUrls: (Array.isArray(part?.mediaPlaceholders) ? part.mediaPlaceholders : []) as string[]
      }
    });

    const questionGroups = Array.isArray(part?.questionGroups) ? part.questionGroups : [];
    const questions: any[] = Array.isArray(part?.questions) ? part.questions : [];
    const questionMap = new Map<number, any>(questions.map((q) => [Number(q?.questionIndex), q]));

    if (questionGroups.length === 0) {
      // Không có group → tạo 1 default group, gom tất cả questions vào đó
      await this.insertPartWithDefaultGroup(tx, createdPart.partId, safePartIndex, questions, questionIdMap);
    } else {
      const createdGroups = await this.insertQuestionGroups(tx, createdPart.partId, questionGroups);
      await this.insertQuestions(tx, part, safePartIndex, questionGroups, questionMap, createdGroups, questionIdMap);
    }
  }

  private async insertPartWithDefaultGroup(
    tx: Prisma.TransactionClient,
    partId: string,
    safePartIndex: number,
    questions: any[],
    questionIdMap: Map<string, string>
  ): Promise<void> {
    if (questions.length === 0) return;

    const defaultGroup = await tx.questionGroup.create({
      data: { partId, instruction: '', groupIndex: 1 }
    });

    const validTypes = new Set(Object.values(QuestionType));

    const allQuestionsData = questions.map((question) => {
      const qIndex = Number(question?.questionIndex ?? question?.questionNumber ?? 0);
      const rawType = question?.questionType ?? '';

      return {
        groupId: defaultGroup.groupId,
        questionNumber: qIndex,
        content: question?.questionText ?? '',
        options: (Array.isArray(question?.options) ? question.options : []) as Prisma.InputJsonValue,
        questionType: validTypes.has(rawType as QuestionType)
          ? (rawType as QuestionType)
          : QuestionType.MULTIPLE_CHOICE,
        _partIndex: safePartIndex,
        _questionIndex: qIndex
      };
    });

    const createdQuestions = await tx.question.createManyAndReturn({
      data: allQuestionsData.map(({ _partIndex, _questionIndex, ...data }) => data)
    });

    allQuestionsData.forEach((q, idx) => {
      questionIdMap.set(`${q._partIndex}_${q._questionIndex}`, createdQuestions[idx].questionId);
    });
  }

  private buildPartContent(part: any): string {
    const title = part?.partTitle ?? '';
    const desc = part?.partDescription ? ` - ${part.partDescription}` : '';
    return title + desc;
  }

  private async insertQuestionGroups(tx: Prisma.TransactionClient, partId: string, questionGroups: any[]) {
    return Promise.all(
      questionGroups.map((group, idx) =>
        tx.questionGroup.create({
          data: {
            partId,
            instruction: group?.groupInstruction ?? '',
            groupIndex: this.safePositiveInt(idx + 1, idx + 1),
            // Media của nhóm (audio/hình) phải được lưu như media của phần
            mediaUrls: (Array.isArray(group?.mediaPlaceholders) ? group.mediaPlaceholders : []) as string[]
          }
        })
      )
    );
  }

  private async insertQuestions(
    tx: Prisma.TransactionClient,
    part: any,
    safePartIndex: number,
    questionGroups: any[],
    questionMap: Map<number, any>,
    createdGroups: { groupId: string }[],
    questionIdMap: Map<string, string>
  ): Promise<void> {
    const validTypes = new Set(Object.values(QuestionType));

    const allQuestionsData = questionGroups.flatMap((group, groupIdx) =>
      (Array.isArray(group?.questionIndices) ? group.questionIndices : []).map((qIndex: number) => {
        const question = questionMap.get(qIndex)!;
        const rawType = question?.questionType ?? part?.questionType ?? '';

        return {
          groupId: createdGroups[groupIdx].groupId,
          questionNumber: qIndex,
          content: question?.questionText ?? '',
          options: (Array.isArray(question?.options) ? question.options : []) as Prisma.InputJsonValue,
          questionType: validTypes.has(rawType as QuestionType)
            ? (rawType as QuestionType)
            : QuestionType.MULTIPLE_CHOICE,
          _partIndex: safePartIndex,
          _questionIndex: qIndex
        };
      })
    );

    const createdQuestions = await tx.question.createManyAndReturn({
      data: allQuestionsData.map(({ _partIndex, _questionIndex, ...data }) => data)
    });

    allQuestionsData.forEach((q, idx) => {
      questionIdMap.set(`${q._partIndex}_${q._questionIndex}`, createdQuestions[idx].questionId);
    });
  }

  private async upsertAnswers(
    tx: Prisma.TransactionClient,
    examId: string,
    answers: any[],
    questionIdMap: Map<string, string>
  ): Promise<void> {
    const answerData = answers.map((ans) => this.buildAnswerData(ans, examId, questionIdMap));

    await Promise.all(
      answerData.map((data) =>
        tx.questionAnswer.upsert({
          where: { questionId: data.questionId },
          create: data,
          update: { correctAnswer: data.correctAnswer, points: data.points }
        })
      )
    );
  }

  private buildAnswerData(ans: any, examId: string, questionIdMap: Map<string, string>) {
    const partIndex = Number(ans?.partIndex ?? 1);
    const questionNumber = Number(ans?.questionNumber ?? 0);

    if (!Number.isFinite(questionNumber) || questionNumber <= 0) {
      throw new BadRequestException('Answer có questionNumber không hợp lệ');
    }

    const questionId = questionIdMap.get(`${partIndex}_${questionNumber}`);
    if (!questionId) {
      throw new BadRequestException(`Không tìm thấy câu hỏi cho answer part ${partIndex} question ${questionNumber}`);
    }

    const correctAnswer = Array.isArray(ans.correctAnswer)
      ? ans.correctAnswer.map(String)
      : // eslint-disable-next-line eqeqeq
        ans.correctAnswer != null
        ? [String(ans.correctAnswer)]
        : [];

    return { examId, questionId, correctAnswer, points: ans.points ?? 0 };
  }

  private safePositiveInt(value: unknown, fallback: number): number {
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? n : fallback;
  }

  async getExamsByExamSetId(examSetId: string) {
    return await this.examRepo.findByExamSetId(examSetId);
  }

  /**
   * Chi tiết đề theo người gọi: sinh viên chỉ xem được đề của lượt làm bài của mình,
   * theo đúng thứ tự đã đảo của mã đề được giao (giống lúc vào thi).
   */
  async getDetailForAccount(examId: string, account: { roleName: string; numberCode?: string }) {
    if (account.roleName !== AppConfig.ROLE.STUDENT) {
      return this.getDetailByIdOrThrow(examId);
    }
    const attempt = account.numberCode
      ? await this.prisma.examAttempt.findFirst({
          where: { examId, studentId: account.numberCode },
          orderBy: { startTime: 'desc' }
        })
      : null;
    if (!attempt) {
      throw new NotFoundException(SAFE_MESSAGES.NOT_FOUND);
    }
    const exam = await this.getDetailByIdOrThrow(examId);
    return {
      ...exam,
      examCode: attempt.examCode,
      parts: ExamShuffleHelper.variantFor(exam.parts, exam.examCodes, attempt.examCode)
    };
  }

  async getDetailByIdOrThrow(examId: string) {
    const exam = await this.examRepo.findDetailById(examId);

    if (!exam) {
      throw new NotFoundException(SAFE_MESSAGES.NOT_FOUND);
    }

    return exam;
  }

  async getExamsByExamSetIds(examSetIds: string[]) {
    return await this.examRepo.findByExamSetIds(examSetIds);
  }

  async hasEssayByExamId(examId: string) {
    return await this.examRepo.hasEssayByExamId(examId);
  }

  async findByExamSetIdWithPagination(examSetId: string, query: ExamSearchDto) {
    const [data, total] = await Promise.all([
      this.examRepo.findManyByExamSetId(examSetId, query),
      this.examRepo.countByExamSetId(examSetId, query)
    ]);

    return paginate(data, total, query);
  }

  async getPdfUrl(examId: string) {
    const exam = await this.examRepo.findById(examId);

    if (!exam) {
      throw new NotFoundException('Đề thi không tồn tại');
    }

    if (!exam.objectKey) {
      throw new BadRequestException('Đề thi không có file pdf');
    }

    const signedUrl = await this.storageService.getSignedUrl({
      filePath: exam.objectKey,
      bucket: env.SUPABASE_STORAGE_BUCKET_EXAM,
      expiresIn: parseInt(env.SUPABASE_SIGNED_URL_EXPIRES_IN)
    });

    return {
      examId: exam.examId,
      title: exam.title,
      examCodes: exam.examCodes,
      pdfUrl: signedUrl,
      objectKey: exam.objectKey
    };
  }

  async updateStatus(examId: string, statusDto: UpdateStatusDto) {
    return this.examRepo.updateById(examId, { status: statusDto.status });
  }

  async findAllObjectKeys() {
    return this.examRepo.findAllObjectKeys();
  }

  async getExamContent(examAttemptId: string, examId: string) {
    const examData = await this.examRepo.findDetailById(examId);

    if (!examData) throw new NotFoundException('Đề thi không tồn tại');
    const shuffledParts = ExamShuffleHelper.shuffleExam(examData.parts, examAttemptId);

    return {
      ...examData,
      parts: shuffledParts
    };
  }
}
