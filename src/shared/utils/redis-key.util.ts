export function getCacheExamDraftKey(examSessionId: string, studentId: string) {
  return `exam:draft:${examSessionId}:${studentId}`;
}

export function getPresenceKey(attemptId: string) {
  return `exam:presence:${attemptId}`;
}
