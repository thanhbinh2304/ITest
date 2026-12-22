import { ExamSessionStatus } from 'generated/prisma/client';

export type StatusFilter =
  | { type: 'allow'; statuses: ExamSessionStatus[] }
  | { type: 'exclude'; statuses: ExamSessionStatus[] };

export type ValidateInvigilatorAssignmentOptions = {
  statusFilter?: StatusFilter;
};
