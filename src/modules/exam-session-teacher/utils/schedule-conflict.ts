import { BadRequestException } from '@nestjs/common';
import { PrismaService } from 'modules/prisma/prisma.service';

type ScheduledSession = { examSessionCode: string; date: Date; duration: number };

/** Lấy các ca (chưa kết thúc) mà giám thị đã được phân công, để kiểm tra trùng lịch. */
export function findActiveAssignmentsWithSchedule(
  prisma: Pick<PrismaService, 'examSessionTeacher'>,
  teacherIds: string[],
  excludeExamSessionId?: string
) {
  return prisma.examSessionTeacher.findMany({
    where: {
      teacherId: { in: teacherIds },
      ...(excludeExamSessionId && { examSessionId: { not: excludeExamSessionId } }),
      examSession: { status: { not: 'FINISHED' } }
    },
    select: { examSession: { select: { examSessionCode: true, date: true, duration: true } } }
  });
}

/**
 * Giám thị không được phân công hai ca thi có khoảng thời gian giao nhau.
 * Khoảng thời gian của ca: [date, date + duration phút).
 */
export function throwIfScheduleConflict(
  assignments: Array<{ examSession: ScheduledSession }>,
  start: Date,
  durationMinutes: number
) {
  const end = start.getTime() + durationMinutes * 60000;
  const conflict = assignments.find(({ examSession }) => {
    const otherStart = new Date(examSession.date).getTime();
    const otherEnd = otherStart + examSession.duration * 60000;
    return otherStart < end && start.getTime() < otherEnd;
  });
  if (conflict) {
    throw new BadRequestException(
      `Giám thị bị trùng lịch: đã được phân công ca ${conflict.examSession.examSessionCode} trùng thời gian`
    );
  }
}

export async function assertNoTeacherScheduleConflict(
  prisma: Pick<PrismaService, 'examSessionTeacher'>,
  teacherIds: string[],
  start: Date,
  durationMinutes: number,
  excludeExamSessionId?: string
) {
  if (teacherIds.length === 0) return;
  throwIfScheduleConflict(
    await findActiveAssignmentsWithSchedule(prisma, teacherIds, excludeExamSessionId),
    start,
    durationMinutes
  );
}
