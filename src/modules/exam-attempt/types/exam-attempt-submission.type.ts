import { ExamAttemptStatus } from 'generated/prisma/enums';
import { QuestionAnswerWithQuestion } from 'modules/question-answer/repositories/question-answer.repository';

export type ForceSubmitCandidate = {
  examAttemptId: string;
  studentId: string;
  examId: string;
  status: ExamAttemptStatus;
  startTime: Date;
  lastResumedAt: Date | null;
  consumedTime: number | null;
};

export type FinalizeExamAttemptSubmissionInput = {
  examSessionId: string;
  studentId: string;
  examId: string;
  examAttemptId: string;
  answers: Array<Record<string, unknown>>;
  questionAnswers?: QuestionAnswerWithQuestion[];
  consumedTime?: number;
};
