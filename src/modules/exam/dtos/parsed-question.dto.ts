export interface ParsedQuestionOption {
  label: string;
  text: string;
}

export interface ParsedQuestion {
  questionNumber: number;
  questionText: string;
  questionType: string;
  options: ParsedQuestionOption[];
  mediaPlaceholders?: null | unknown[];
}

export interface ParsedQuestionGroup {
  groupInstruction?: string;
  questionIndices: number[];
}

export interface ParsedPart {
  partIndex: number;
  partTitle: string;
  partDescription: string | null;
  questionType: string;
  mediaPlaceholders: unknown[];
  questionGroups: ParsedQuestionGroup[];
  questions: ParsedQuestion[];
}

export interface ParsedExamJson {
  hasParts: boolean;
  parts: ParsedPart[];
}
